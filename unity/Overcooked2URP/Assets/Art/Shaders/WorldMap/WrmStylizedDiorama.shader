Shader "Overcooked/WrmStylizedDiorama"
{
    Properties
    {
        _BaseColor ("Base Color", Color) = (1, 1, 1, 1)
        _BaseMap ("Base Map", 2D) = "white" {}
        [Normal] _BumpMap ("Normal Map", 2D) = "bump" {}
        _BumpScale ("Normal Scale", Range(0, 2)) = 0.55
        _Metallic ("Metallic", Range(0, 1)) = 0.0
        _Smoothness ("Smoothness", Range(0, 1)) = 0.28
        _EmissionColor ("Emission Color", Color) = (0, 0, 0, 1)
        _VertexColorStrength ("Vertex Color Strength", Range(0, 1)) = 0.85
        _RimColor ("Stylized Rim Color", Color) = (1.0, 0.97, 0.88, 1)
        _RimStrength ("Rim Strength", Range(0, 1)) = 0.16
        _ShadowTint ("Warm/Cool Shadow Tint", Color) = (0.54, 0.66, 0.86, 1)
        _WindStrength ("Wind Sway Amplitude", Range(0, 0.3)) = 0.0
        _WindSpeed ("Wind Sway Speed", Range(0, 5)) = 1.8
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" "Queue" = "Geometry" }
        LOD 200

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile _ _SHADOWS_SOFT
            #pragma multi_compile _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile_fog
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS   : NORMAL;
                float4 tangentOS  : TANGENT;
                float2 uv         : TEXCOORD0;
                float4 color      : COLOR;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS  : SV_POSITION;
                float3 positionWS  : TEXCOORD0;
                float3 normalWS    : TEXCOORD1;
                float4 tangentWS   : TEXCOORD2;
                float2 uv          : TEXCOORD3;
                float4 color       : TEXCOORD4;
                float  fogFactor   : TEXCOORD5;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            TEXTURE2D(_BaseMap); SAMPLER(sampler_BaseMap);
            TEXTURE2D(_BumpMap); SAMPLER(sampler_BumpMap);

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseColor;
                float4 _BaseMap_ST;
                float  _BumpScale;
                float  _Metallic;
                float  _Smoothness;
                float4 _EmissionColor;
                float  _VertexColorStrength;
                float4 _RimColor;
                float  _RimStrength;
                float4 _ShadowTint;
                float  _WindStrength;
                float  _WindSpeed;
            CBUFFER_END

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                UNITY_SETUP_INSTANCE_ID(IN);
                UNITY_TRANSFER_INSTANCE_ID(IN, OUT);

                float3 posOS = IN.positionOS.xyz;
                float3 posWS = TransformObjectToWorld(posOS);

                // Subtle vertex-color-masked wind sway for canopies/bamboo/banners
                if (_WindStrength > 0.0001)
                {
                    float heightMask = saturate((IN.color.g - 0.65) * 3.0);
                    float phase = _Time.y * _WindSpeed + posWS.x * 0.45 + posWS.z * 0.37;
                    float sway = sin(phase) * 0.7 + sin(phase * 2.13 + 1.1) * 0.3;
                    posWS.x += sway * _WindStrength * heightMask;
                    posWS.z += cos(phase * 0.85) * _WindStrength * 0.55 * heightMask;
                }

                OUT.positionWS = posWS;
                OUT.positionCS = TransformWorldToHClip(posWS);

                VertexNormalInputs nrm = GetVertexNormalInputs(IN.normalOS, IN.tangentOS);
                OUT.normalWS = nrm.normalWS;
                OUT.tangentWS = float4(nrm.tangentWS, IN.tangentOS.w * GetOddNegativeScale());
                OUT.uv = TRANSFORM_TEX(IN.uv, _BaseMap);
                OUT.color = IN.color;
                OUT.fogFactor = ComputeFogFactor(OUT.positionCS.z);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(IN);

                half4 texCol = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, IN.uv);
                half3 vcol = lerp(half3(1.0, 1.0, 1.0), IN.color.rgb, (half)_VertexColorStrength);
                half3 albedo = texCol.rgb * _BaseColor.rgb * vcol;

                // Tangent-space normal map
                half3 normalTS = UnpackNormalScale(SAMPLE_TEXTURE2D(_BumpMap, sampler_BumpMap, IN.uv), _BumpScale);
                float3 bitangent = cross(IN.normalWS, IN.tangentWS.xyz) * IN.tangentWS.w;
                float3 N = normalize(normalTS.x * IN.tangentWS.xyz + normalTS.y * bitangent + normalTS.z * IN.normalWS);
                float3 V = normalize(GetWorldSpaceViewDir(IN.positionWS));

                // Crisp warm-key vs cool-sky-shadow miniature diorama lighting + SSAO
                float4 shadowCoord = TransformWorldToShadowCoord(IN.positionWS);
                Light mainLight = GetMainLight(shadowCoord);
                half shadowAtten = lerp(0.22h, 1.0h, mainLight.shadowAttenuation);

                half NdotL_raw = dot(N, mainLight.direction);
                half NdotL = saturate(NdotL_raw * 0.56h + 0.44h);
                half litTerm = saturate(NdotL_raw) * shadowAtten;

                half3 ambientSH = SampleSH(N);
                #if defined(_SCREEN_SPACE_OCCLUSION)
                    float2 screenUV = GetNormalizedScreenSpaceUV(IN.positionCS);
                    AmbientOcclusionFactor aoFactor = GetScreenSpaceAmbientOcclusion(screenUV);
                    ambientSH *= aoFactor.indirectAmbientOcclusion;
                    litTerm *= lerp(1.0h, aoFactor.directAmbientOcclusion, 0.62h);
                #endif

                half3 shadowFill = _ShadowTint.rgb * (ambientSH * 0.72h + half3(0.06h, 0.09h, 0.16h));
                half3 keyContrib = mainLight.color * 0.84h;
                half3 diffuseLight = lerp(shadowFill, keyContrib, litTerm)
                                   + ambientSH * (0.18h + 0.14h * NdotL);

                // Soft Blinn-Phong specular + stylized sky-dome sheen on glossy glass/chrome/brass!
                float3 H = normalize(mainLight.direction + V);
                half NdotH = saturate(dot(N, H));
                half specPow = exp2(2.6h + _Smoothness * 7.6h);
                half specStrength = lerp(0.05h, 0.72h, _Smoothness) * lerp(1.0h, 1.85h, _Metallic);
                half3 specColor = lerp(half3(1.0, 0.97, 0.90), albedo, _Metallic);
                half3 specular = specColor * pow(NdotH, specPow) * specStrength * shadowAtten * (mainLight.color * 0.84h);

                half fresnel = pow(1.0h - saturate(dot(N, V)), 3.2h);
                half glossMask = smoothstep(0.55h, 0.90h, (half)_Smoothness);
                float3 R = reflect(-V, N);
                half skyBand = smoothstep(0.05h, 0.48h, (half)R.y) * 0.34h + smoothstep(0.54h, 0.66h, (half)R.y) * 0.48h;
                half3 skyRefl = lerp(half3(0.58, 0.84, 1.0), half3(1.0, 0.99, 0.95), smoothstep(0.45h, 0.72h, (half)R.y))
                              * skyBand * glossMask * lerp(0.28h, 0.78h, fresnel);

                // Subtle miniature toy rim highlight on sunlit upper edges
                half upMask = saturate(N.y * 0.5h + 0.5h);
                half3 rim = _RimColor.rgb * fresnel * _RimStrength * upMask * 0.82h;

                half3 color = albedo * diffuseLight + specular + skyRefl + rim + _EmissionColor.rgb;
                color = MixFog(color, IN.fogFactor);
                return half4(color, 1.0h);
            }
            ENDHLSL
        }

        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode" = "ShadowCaster" }
            ZWrite On
            ZTest LEqual
            ColorMask 0

            HLSLPROGRAM
            #pragma vertex ShadowVert
            #pragma fragment ShadowFrag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"

            float3 _LightDirection;
            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings   { float4 positionCS : SV_POSITION; };

            Varyings ShadowVert(Attributes IN)
            {
                Varyings OUT;
                UNITY_SETUP_INSTANCE_ID(IN);
                float3 posWS = TransformObjectToWorld(IN.positionOS.xyz);
                float3 nrmWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.positionCS = TransformWorldToHClip(ApplyShadowBias(posWS, nrmWS, _LightDirection));
                return OUT;
            }
            half4 ShadowFrag(Varyings IN) : SV_Target { return 0; }
            ENDHLSL
        }

        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode" = "DepthOnly" }
            ZWrite On
            ColorMask 0

            HLSLPROGRAM
            #pragma vertex DepthVert
            #pragma fragment DepthFrag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            struct Attributes { float4 positionOS : POSITION; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings   { float4 positionCS : SV_POSITION; };
            Varyings DepthVert(Attributes IN)
            {
                Varyings OUT;
                UNITY_SETUP_INSTANCE_ID(IN);
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                return OUT;
            }
            half4 DepthFrag(Varyings IN) : SV_Target { return 0; }
            ENDHLSL
        }

        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode" = "DepthNormals" }
            ZWrite On

            HLSLPROGRAM
            #pragma vertex DNVert
            #pragma fragment DNFrag
            #pragma multi_compile_instancing
            #pragma multi_compile_fragment _ _GBUFFER_NORMALS_OCT
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings   { float4 positionCS : SV_POSITION; half3 normalWS : TEXCOORD0; };
            Varyings DNVert(Attributes IN)
            {
                Varyings OUT;
                UNITY_SETUP_INSTANCE_ID(IN);
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.normalWS = half3(TransformObjectToWorldNormal(IN.normalOS));
                return OUT;
            }
            half4 DNFrag(Varyings IN) : SV_Target
            {
                #if defined(_GBUFFER_NORMALS_OCT)
                    float3 nWS = normalize(IN.normalWS);
                    float2 octN = PackNormalOctQuadEncode(nWS);
                    float2 remapOct = saturate(octN * 0.5 + 0.5);
                    return half4(PackFloat2To888(remapOct), 0.0);
                #else
                    return half4(NormalizeNormalPerPixel(IN.normalWS), 0.0);
                #endif
            }
            ENDHLSL
        }
    }
    FallBack Off
}
