Shader "Overcooked/WrmStylizedTerrain"
{
    Properties
    {
        _BaseColor ("Top Grass Tint", Color) = (0.514, 0.725, 0.369, 1)
        _SunlitColor ("Sunlit Meadow Tint", Color) = (0.690, 0.831, 0.486, 1)
        _CliffColor ("Cliff Strata Tint", Color) = (0.714, 0.549, 0.376, 1)
        _ShoreSandColor ("Shoreline Sand Tint", Color) = (0.945, 0.847, 0.624, 1)
        _GrassMap ("Grass Albedo", 2D) = "white" {}
        [Normal] _GrassNormal ("Grass Normal", 2D) = "bump" {}
        _CliffMap ("Cliff Albedo", 2D) = "white" {}
        [Normal] _CliffNormal ("Cliff Normal", 2D) = "bump" {}
        _TopTile ("Top World Tile Scale", Float) = 0.22
        _CliffTile ("Cliff Triplanar Tile Scale", Float) = 0.34
        _BumpScale ("Normal Strength", Range(0, 2)) = 0.55
        _CliffSlopeStart ("Cliff Slope Start", Range(0.2, 0.95)) = 0.62
        _CliffSlopeEnd ("Cliff Slope End", Range(0.3, 0.99)) = 0.84
        _ShoreHeight ("Shore Sand Max Y", Float) = 0.04
        _VertexColorStrength ("Vertex Color Biome Mix", Range(0, 1)) = 0.90
        _Smoothness ("Smoothness", Range(0, 1)) = 0.16
        _ShadowTint ("Shadow Fill Tint", Color) = (0.60, 0.70, 0.84, 1)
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

            // Smooth low-frequency meadow wave noise (zero muddy high-freq artifacts)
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

                // World-space macro meadow variation (rich Tiny Glade painterly patches + elevation warmth!)
                float macro = vnoise(posWS.xz * 0.11) * 0.55 + vnoise(posWS.xz * 0.29 + 7.3) * 0.30 + vnoise(posWS.xz * 0.65 - 3.1) * 0.15;
                float2 uvTop = posWS.xz * _TopTile;
                half3 grassTex = SAMPLE_TEXTURE2D(_GrassMap, sampler_GrassMap, uvTop).rgb;

                // Blend base biome vertex color with warm sunlit patches & subtle height gradient
                half3 biomeBase = lerp(_BaseColor.rgb, IN.color.rgb, (half)_VertexColorStrength);
                half elevLift = saturate((half)(posWS.y * 0.28 + 0.15));
                half3 meadowTint = lerp(biomeBase * 0.86h, lerp(biomeBase, _SunlitColor.rgb, 0.32h) * (1.06h + elevLift * 0.08h), (half)macro);
                // Painterly grass brush detail around 1.0
                half grassDetail = dot(grassTex, half3(0.33h, 0.52h, 0.15h)) / 0.60h;
                half3 topAlbedo = meadowTint * lerp(0.84h, 1.15h, saturate(grassDetail * 0.55h + 0.22h));

                // Triplanar cliff strata on steep sides (prevents texture stretching on cutaways!)
                float3 an = abs(Ngeom);
                float2 uvSideX = float2(posWS.z, posWS.y) * _CliffTile;
                float2 uvSideZ = float2(posWS.x, posWS.y) * _CliffTile;
                float sideWeight = saturate(an.x / max(an.x + an.z, 0.0001));
                half3 cliffTex = lerp(
                    SAMPLE_TEXTURE2D(_CliffMap, sampler_CliffMap, uvSideZ).rgb,
                    SAMPLE_TEXTURE2D(_CliffMap, sampler_CliffMap, uvSideX).rgb,
                    (half)sideWeight);
                // Subtle stylized geological strata bands along world Y
                float strataBand = 0.88 + 0.14 * sin(posWS.y * 11.0 + vnoise(posWS.xz * 0.4) * 2.2);
                half3 cliffAlbedo = cliffTex * (_CliffColor.rgb * 1.18h) * (half)strataBand;

                // Smooth slope mask: flat tops = grass/biome, steep slopes = stratified cliff
                half topMask = smoothstep((half)_CliffSlopeStart, (half)_CliffSlopeEnd, (half)Ngeom.y);
                half3 albedo = lerp(cliffAlbedo, topAlbedo, topMask);

                // Subtle wet sandy shoreline rim right near water level (y <= _ShoreHeight)
                half shoreMask = smoothstep((half)(_ShoreHeight + 0.12), (half)(_ShoreHeight - 0.16), (half)posWS.y);
                albedo = lerp(albedo, lerp(albedo, _ShoreSandColor.rgb, 0.55h), shoreMask * 0.65h);

                // World-space top normal perturbation for soft meadow texture depth
                half3 gN = UnpackNormalScale(SAMPLE_TEXTURE2D(_GrassNormal, sampler_GrassNormal, uvTop), _BumpScale * topMask);
                float3 N = normalize(Ngeom + float3(gN.x, 0.0, gN.y) * 0.45);
                float3 V = normalize(GetWorldSpaceViewDir(posWS));

                // URP main directional light + shadows + SSAO
                float4 shadowCoord = TransformWorldToShadowCoord(posWS);
                Light mainLight = GetMainLight(shadowCoord);
                half shadowAtten = lerp(0.36h, 1.0h, mainLight.shadowAttenuation);

                half NdotL_raw = dot(N, mainLight.direction);
                half NdotL = saturate(NdotL_raw * 0.60h + 0.40h);
                half litTerm = saturate(NdotL_raw) * shadowAtten;

                half3 ambientSH = SampleSH(N);
                #if defined(_SCREEN_SPACE_OCCLUSION)
                    float2 screenUV = GetNormalizedScreenSpaceUV(IN.positionCS);
                    AmbientOcclusionFactor aoFactor = GetScreenSpaceAmbientOcclusion(screenUV);
                    ambientSH *= aoFactor.indirectAmbientOcclusion;
                    litTerm *= lerp(1.0h, aoFactor.directAmbientOcclusion, 0.45h);
                #endif

                half3 diffuseLight = lerp(_ShadowTint.rgb * ambientSH * 0.92h, mainLight.color * 1.04h, litTerm)
                                   + ambientSH * (0.30h + 0.15h * NdotL);

                // Very subtle matte velvet sheen on sunlit slopes
                float3 H = normalize(mainLight.direction + V);
                half spec = pow(saturate(dot(N, H)), 14.0h) * (half)_Smoothness * 0.15h * shadowAtten;

                half3 color = albedo * diffuseLight + mainLight.color * spec;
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
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct Varyings   { float4 positionCS : SV_POSITION; float3 normalWS : TEXCOORD0; };
            Varyings DNVert(Attributes IN)
            {
                Varyings OUT;
                UNITY_SETUP_INSTANCE_ID(IN);
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                return OUT;
            }
            half4 DNFrag(Varyings IN) : SV_Target { return half4(normalize(IN.normalWS), 0.0); }
            ENDHLSL
        }
    }
    FallBack Off
}
