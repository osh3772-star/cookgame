Shader "Overcooked/WrmStylizedWater"
{
    Properties
    {
        _ShallowColor ("Shallow Turquoise", Color) = (0.35, 0.89, 0.91, 1)
        _MidColor ("Mid Cerulean", Color) = (0.16, 0.65, 0.86, 1)
        _DeepColor ("Deep Ocean Azure", Color) = (0.10, 0.46, 0.74, 1)
        _FoamColor ("Shoreline Foam Color", Color) = (0.97, 0.995, 1.0, 1)
        _DepthMax ("Depth Fade Distance", Float) = 2.4
        _FoamWidth ("Shoreline Foam Width", Float) = 0.44
        _WaveSpeed ("Wave Scroll Speed", Float) = 0.34
        _WaveScale ("Ripple Scale", Float) = 0.26
        _SparkleStrength ("Sun Glint Strength", Range(0, 1)) = 0.40
    }

    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent" "RenderPipeline" = "UniversalPipeline" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off

        Pass
        {
            Name "StylizedWaterForward"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile _ _SHADOWS_SOFT
            #pragma multi_compile_fog

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareDepthTexture.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv         : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float4 screenPos  : TEXCOORD1;
                float  fogFactor  : TEXCOORD2;
            };

            CBUFFER_START(UnityPerMaterial)
                float4 _ShallowColor;
                float4 _MidColor;
                float4 _DeepColor;
                float4 _FoamColor;
                float  _DepthMax;
                float  _FoamWidth;
                float  _WaveSpeed;
                float  _WaveScale;
                float  _SparkleStrength;
            CBUFFER_END

            float hash21(float2 p)
            {
                p = frac(p * float2(127.1, 311.7));
                p += dot(p, p + 34.23);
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

            float wavePattern(float2 xz, float t)
            {
                float n1 = vnoise(xz * _WaveScale + float2(t * 0.42, t * 0.26));
                float n2 = vnoise(xz * (_WaveScale * 1.92) + float2(-t * 0.30, t * 0.46));
                return n1 * 0.60 + n2 * 0.40;
            }

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                float3 posWS = TransformObjectToWorld(IN.positionOS.xyz);
                OUT.positionWS = posWS;
                OUT.positionCS = TransformWorldToHClip(posWS);
                OUT.screenPos = ComputeScreenPos(OUT.positionCS);
                OUT.fogFactor = ComputeFogFactor(OUT.positionCS.z);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                float3 posWS = IN.positionWS;
                float t = _Time.y * _WaveSpeed;

                // Scene depth vs water eye depth for crisp crystal shallows & clean shoreline foam
                float2 screenUV = IN.screenPos.xy / max(IN.screenPos.w, 0.0001);
                float rawSceneDepth = SampleSceneDepth(screenUV);
                float sceneEyeDepth = LinearEyeDepth(rawSceneDepth, _ZBufferParams);
                float depthDiff = max(0.0, sceneEyeDepth - IN.screenPos.w);

                // Keep World 2 Sunken Crystal Mine quarry basin (2-5 & 2-6 below sea level) completely dry!
                if (posWS.x > -58.5 && posWS.x < -45.2 && posWS.z > -16.8 && posWS.z < -8.6 && depthDiff < 1.38)
                {
                    clip(-1);
                }

                // Luminous Overcooked 2 / Link's Awakening turquoise-cerulean-azure gradient
                float depthT = saturate(depthDiff / max(_DepthMax, 0.1));
                half3 waterCol = lerp(_ShallowColor.rgb, _MidColor.rgb, smoothstep(0.0, 0.42, depthT));
                waterCol = lerp(waterCol, _DeepColor.rgb, smoothstep(0.32, 1.0, depthT));

                // Soft painterly ocean swell bands & sunlit shallow dapple (ZERO Voronoi hex tiles, ZERO blurry ovals!)
                float w1 = wavePattern(posWS.xz, t);
                float w2 = wavePattern(posWS.xz * 1.55 + float2(5.2, -3.1), -t * 0.72);
                half swellLight = smoothstep(0.44h, 0.84h, (half)(w1 * 0.58 + w2 * 0.42));
                waterCol += half3(0.05, 0.11, 0.15) * swellLight;

                // Delicate organic underwater sunlight dapple ONLY inside shallow turquoise rim
                float dappleA = vnoise(posWS.xz * 0.95 + float2(t * 0.38, -t * 0.25));
                float dappleB = vnoise(posWS.xz * 1.50 - float2(t * 0.28, t * 0.40));
                half shallowDapple = smoothstep(0.46h, 0.78h, (half)(dappleA * dappleB * 1.82));
                half shallowMask = (1.0h - (half)smoothstep(0.0, 0.44, depthT));
                waterCol += half3(0.16, 0.26, 0.25) * shallowDapple * shallowMask;

                // Fine delicate sunlit water shimmer lines (crisp & tiny, never fuzzy white blotches!)
                float fineA = vnoise(posWS.xz * float2(0.42, 1.45) + float2(t * 0.36, -t * 0.14));
                float fineB = vnoise(posWS.xz * float2(0.85, 2.20) - float2(t * 0.22, t * 0.20));
                half fineShimmer = smoothstep(0.79h, 0.89h, (half)(fineA * 0.62 + fineB * 0.38))
                                 * (half)smoothstep(0.28, 0.75, depthT);
                waterCol = lerp(waterCol, half3(0.72, 0.93, 1.0), fineShimmer * 0.18h);

                // Clean organic Perlin-warped shoreline collar + single gentle lapping ring (ZERO zebra stripes!)
                float foamNoise = vnoise(posWS.xz * 1.45 + float2(t * 0.42, -t * 0.30)) * 0.65
                                + vnoise(posWS.xz * 3.05 - float2(t * 0.25, t * 0.36)) * 0.35;
                float warpedDepth = depthDiff + (foamNoise - 0.5) * 0.12;
                float innerCollar = smoothstep(max(0.03, _FoamWidth * 0.42), 0.006, warpedDepth);

                float lapCycle = frac(-t * 0.30 + foamNoise * 0.28);
                float lapRadius = lerp(max(0.08, _FoamWidth * 0.24), max(0.20, _FoamWidth * 1.28), lapCycle);
                float lapAlpha = sin(lapCycle * 3.14159265);
                float outerLap = smoothstep(0.068, 0.014, abs(warpedDepth - lapRadius))
                               * lapAlpha
                               * smoothstep(_FoamWidth * 1.55, _FoamWidth * 0.18, depthDiff)
                               * 0.58;

                half foamMask = saturate((half)max(innerCollar * 0.90, outerLap));
                waterCol = lerp(waterCol, _FoamColor.rgb, foamMask);

                // Soft wave-perturbed normal for golden sun sparkles & sky Fresnel sheen
                float eps = 0.24;
                float wx = wavePattern(posWS.xz + float2(eps, 0.0), t) - w1;
                float wz = wavePattern(posWS.xz + float2(0.0, eps), t) - w1;
                float3 N = normalize(float3(-wx * 1.4, 1.0, -wz * 1.4));
                float3 V = normalize(GetWorldSpaceViewDir(posWS));

                Light mainLight = GetMainLight(TransformWorldToShadowCoord(posWS));
                float3 H = normalize(mainLight.direction + V);
                half glint = pow(saturate(dot(N, H)), 64.0h) * (half)_SparkleStrength * (1.0h - foamMask);
                half fresnel = pow(1.0h - saturate(dot(N, V)), 3.2h) * 0.28h;

                half3 finalCol = waterCol * lerp(0.84h, 1.04h, mainLight.shadowAttenuation)
                               + (mainLight.color * 0.85h) * glint
                               + half3(0.56, 0.86, 1.00) * fresnel;
                finalCol = MixFog(finalCol, IN.fogFactor);

                half alpha = lerp(0.84h, 0.98h, saturate((half)depthT * 1.65h + foamMask));
                return half4(finalCol, alpha);
            }
            ENDHLSL
        }
    }
    FallBack Off
}
