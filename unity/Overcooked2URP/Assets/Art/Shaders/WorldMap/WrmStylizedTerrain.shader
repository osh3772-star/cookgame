Shader "Overcooked/WrmStylizedTerrain"
{
    Properties
    {
        _BaseColor ("Top Grass Tint", Color) = (0.48, 0.77, 0.34, 1)
        _SunlitColor ("Sunlit Meadow Tint", Color) = (0.72, 0.89, 0.44, 1)
        _CliffColor ("Cliff Strata Tint", Color) = (0.73, 0.55, 0.36, 1)
        _ShoreSandColor ("Shoreline Sand Tint", Color) = (0.96, 0.86, 0.62, 1)
        _GrassMap ("Grass Albedo", 2D) = "white" {}
        [Normal] _GrassNormal ("Grass Normal", 2D) = "bump" {}
        _CliffMap ("Cliff Albedo", 2D) = "white" {}
        [Normal] _CliffNormal ("Cliff Normal", 2D) = "bump" {}
        _TopTile ("Top World Tile Scale", Float) = 0.28
        _CliffTile ("Cliff Triplanar Tile Scale", Float) = 0.36
        _BumpScale ("Normal Strength", Range(0, 2)) = 0.72
        _CliffSlopeStart ("Cliff Slope Start", Range(0.2, 0.95)) = 0.62
        _CliffSlopeEnd ("Cliff Slope End", Range(0.3, 0.99)) = 0.84
        _ShoreHeight ("Shore Sand Max Y", Float) = 0.04
        _VertexColorStrength ("Vertex Color Biome Mix", Range(0, 1)) = 0.92
        _Smoothness ("Smoothness", Range(0, 1)) = 0.16
        _ShadowTint ("Shadow Fill Tint", Color) = (0.50, 0.64, 0.84, 1)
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
                float4 color      : COLOR;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS   : TEXCOORD1;
                float4 color      : TEXCOORD2;
                float  fogFactor  : TEXCOORD3;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            TEXTURE2D(_GrassMap);    SAMPLER(sampler_GrassMap);
            TEXTURE2D(_GrassNormal); SAMPLER(sampler_GrassNormal);
            TEXTURE2D(_CliffMap);    SAMPLER(sampler_CliffMap);
            TEXTURE2D(_CliffNormal); SAMPLER(sampler_CliffNormal);

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseColor;
                float4 _SunlitColor;
                float4 _CliffColor;
                float4 _ShoreSandColor;
                float  _TopTile;
                float  _CliffTile;
                float  _BumpScale;
                float  _CliffSlopeStart;
                float  _CliffSlopeEnd;
                float  _ShoreHeight;
                float  _VertexColorStrength;
                float  _Smoothness;
                float4 _ShadowTint;
            CBUFFER_END

            float hash21(float2 p)
            {
                p = frac(p * float2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return frac(p.x * p.y);
            }

            float vnoise(float2 p)
            {
                float2 i = floor(p);
                float2 f = frac(p);
                f = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + float2(1, 0));
                float c = hash21(i + float2(0, 1));
                float d = hash21(i + float2(1, 1));
                return lerp(lerp(a, b, f.x), lerp(c, d, f.x), f.y);
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                UNITY_SETUP_INSTANCE_ID(IN);
                UNITY_TRANSFER_INSTANCE_ID(IN, OUT);
                float3 posWS = TransformObjectToWorld(IN.positionOS.xyz);
                OUT.positionWS = posWS;
                OUT.positionCS = TransformWorldToHClip(posWS);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.color = IN.color;
                OUT.fogFactor = ComputeFogFactor(OUT.positionCS.z);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(IN);
                float3 posWS = IN.positionWS;
                float3 Ngeom = normalize(IN.normalWS);

                // Painterly Tiny-Glade macro meadow waves + crisp brushstroke texture detail
                float macro = vnoise(posWS.xz * 0.11) * 0.50 + vnoise(posWS.xz * 0.30 + 7.3) * 0.32 + vnoise(posWS.xz * 0.78 - 3.1) * 0.18;
                float2 uvTop = posWS.xz * _TopTile;
                half3 grassTex = SAMPLE_TEXTURE2D(_GrassMap, sampler_GrassMap, uvTop).rgb;

                half3 biomeBase = lerp(_BaseColor.rgb, IN.color.rgb, (half)_VertexColorStrength);
                half elevLift = saturate((half)(posWS.y * 0.24 + 0.12));
                half3 meadowTint = lerp(biomeBase * 0.80h, lerp(biomeBase, _SunlitColor.rgb, 0.28h) * (1.06h + elevLift * 0.06h), (half)macro);
                half grassDetail = dot(grassTex, half3(0.32h, 0.54h, 0.14h)) / 0.58h;
                half3 topAlbedo = meadowTint * lerp(0.80h, 1.18h, saturate(grassDetail * 0.62h + 0.20h));

                // Triplanar stylized cliff strata on steep sides
                float3 an = abs(Ngeom);
                float2 uvSideX = float2(posWS.z, posWS.y) * _CliffTile;
                float2 uvSideZ = float2(posWS.x, posWS.y) * _CliffTile;
                float sideWeight = saturate(an.x / max(an.x + an.z, 0.0001));
                half3 cliffTex = lerp(
                    SAMPLE_TEXTURE2D(_CliffMap, sampler_CliffMap, uvSideZ).rgb,
                    SAMPLE_TEXTURE2D(_CliffMap, sampler_CliffMap, uvSideX).rgb,
                    (half)sideWeight);
                float strataBand = 0.82 + 0.20 * sin(posWS.y * 12.5 + vnoise(posWS.xz * 0.45) * 2.5);
                float vertCrevice = 0.88 + 0.14 * vnoise(float2(posWS.x + posWS.z, posWS.y * 0.5) * 1.4);
                half3 cliffAlbedo = cliffTex * (_CliffColor.rgb * 1.14h) * (half)(strataBand * vertCrevice);

                // Crisp grass-overhang rim darkening along cliff top lip!
                half topMask = smoothstep((half)_CliffSlopeStart, (half)_CliffSlopeEnd, (half)Ngeom.y);
                half rimEdge = (1.0h - abs(topMask * 2.0h - 1.0h));
                half3 albedo = lerp(cliffAlbedo, topAlbedo, topMask) * lerp(1.0h, 0.78h, rimEdge * 0.72h);

                // Warm sandy shoreline transition + wet waterline darkening
                half shoreMask = smoothstep((half)(_ShoreHeight + 0.14), (half)(_ShoreHeight - 0.16), (half)posWS.y);
                half wetBand = smoothstep((half)(_ShoreHeight - 0.02), (half)(_ShoreHeight - 0.22), (half)posWS.y);
                albedo = lerp(albedo, lerp(albedo, _ShoreSandColor.rgb, 0.54h), shoreMask * 0.64h);
                albedo *= lerp(1.0h, 0.78h, wetBand);

                // Crisp world-space top + triplanar cliff normal perturbation
                half3 gN = UnpackNormalScale(SAMPLE_TEXTURE2D(_GrassNormal, sampler_GrassNormal, uvTop), _BumpScale * 1.20 * topMask);
                half3 cN = UnpackNormalScale(
                    lerp(SAMPLE_TEXTURE2D(_CliffNormal, sampler_CliffNormal, uvSideZ),
                         SAMPLE_TEXTURE2D(_CliffNormal, sampler_CliffNormal, uvSideX), (half)sideWeight),
                    _BumpScale * 1.00 * (1.0h - topMask));
                float3 N = normalize(Ngeom + float3(gN.x + cN.x * 0.5, 0.0, gN.y + cN.y * 0.5) * 0.56);
                float3 V = normalize(GetWorldSpaceViewDir(posWS));

                // Warm-key vs cool-sky-shadow miniature diorama lighting + SSAO
                float4 shadowCoord = TransformWorldToShadowCoord(posWS);
                Light mainLight = GetMainLight(shadowCoord);
                half shadowAtten = lerp(0.28h, 1.0h, mainLight.shadowAttenuation);

                half NdotL_raw = dot(N, mainLight.direction);
                half NdotL = saturate(NdotL_raw * 0.55h + 0.45h);
                half litTerm = saturate(NdotL_raw) * shadowAtten;

                half3 ambientSH = SampleSH(N);
                #if defined(_SCREEN_SPACE_OCCLUSION)
                    float2 screenUV = GetNormalizedScreenSpaceUV(IN.positionCS);
                    AmbientOcclusionFactor aoFactor = GetScreenSpaceAmbientOcclusion(screenUV);
                    ambientSH *= aoFactor.indirectAmbientOcclusion;
                    litTerm *= lerp(1.0h, aoFactor.directAmbientOcclusion, 0.58h);
                #endif

                half3 shadowFill = _ShadowTint.rgb * (ambientSH * 0.74h + half3(0.06h, 0.09h, 0.16h));
                half3 diffuseLight = lerp(shadowFill, mainLight.color * 0.84h, litTerm)
                                   + ambientSH * (0.20h + 0.14h * NdotL);

                float3 H = normalize(mainLight.direction + V);
                half specRough = lerp((half)_Smoothness, 0.56h, wetBand);
                half spec = pow(saturate(dot(N, H)), lerp(14.0h, 38.0h, wetBand)) * specRough * 0.18h * shadowAtten;

                half3 color = albedo * diffuseLight + mainLight.color * 0.80h * spec;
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
