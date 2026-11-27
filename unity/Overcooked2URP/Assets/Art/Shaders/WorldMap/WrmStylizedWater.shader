Shader "Overcooked/WrmStylizedWater"
{
    Properties
    {
        _ShallowColor ("Shallow Turquoise", Color) = (0.333, 0.785, 0.835, 1)
        _MidColor ("Mid Cerulean", Color) = (0.195, 0.585, 0.725, 1)
        _DeepColor ("Deep Ocean Teal", Color) = (0.125, 0.405, 0.585, 1)
        _FoamColor ("Shoreline Foam Color", Color) = (0.945, 0.985, 0.995, 1)
        _DepthMax ("Depth Fade Distance", Float) = 3.2
        _FoamWidth ("Shoreline Foam Width", Float) = 0.85
        _WaveSpeed ("Wave Scroll Speed", Float) = 0.35
        _WaveScale ("Ripple Scale", Float) = 0.28
        _SparkleStrength ("Sun Glint Strength", Range(0, 1)) = 0.38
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

            // Stylized cellular caustic highlight
            float wavePattern(float2 xz, float t)
            {
                float n1 = vnoise(xz * _WaveScale + float2(t * 0.45, t * 0.28));
                float n2 = vnoise(xz * (_WaveScale * 1.85) + float2(-t * 0.32, t * 0.51));
                return n1 * 0.6 + n2 * 0.4;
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

                // Scene depth vs water surface eye depth for shoreline foam & turquoise shallows!
                float2 screenUV = IN.screenPos.xy / max(IN.screenPos.w, 0.0001);
                float rawSceneDepth = SampleSceneDepth(screenUV);
                float sceneEyeDepth = LinearEyeDepth(rawSceneDepth, _ZBufferParams);
                float depthDiff = max(0.0, sceneEyeDepth - IN.screenPos.w);

                float depthT = saturate(depthDiff / max(_DepthMax, 0.1));
                half3 waterCol = lerp(_ShallowColor.rgb, _MidColor.rgb, smoothstep(0.0, 0.45, depthT));
                waterCol = lerp(waterCol, _DeepColor.rgb, smoothstep(0.35, 1.0, depthT));

                // Dual-layer stylized wave ripples, caustics & Wind-Waker open-sea wave crests!
                float w1 = wavePattern(posWS.xz, t);
                float w2 = wavePattern(posWS.xz * 1.65 + float2(5.2, -3.1), -t * 0.8);
                half caustic = smoothstep(0.60, 0.82, (half)(w1 * 0.55 + w2 * 0.45));
                waterCol += half3(0.16, 0.24, 0.26) * caustic * (1.0h - (half)depthT * 0.45h);

                // Subtle painted open-ocean wave crest streaks (visible cleanly from overview too!)
                float crestWave = vnoise(posWS.xz * float2(0.16, 0.42) + float2(t * 0.35, -t * 0.18));
                float crestBreak = vnoise(posWS.xz * 0.32 - float2(t * 0.15, t * 0.25));
                half openCrest = smoothstep(0.73, 0.86, (half)(crestWave * 0.72 + crestBreak * 0.28)) * (half)smoothstep(0.25, 0.85, depthT);
                waterCol = lerp(waterCol, _FoamColor.rgb, openCrest * 0.30h);

                // Animated stylized shoreline foam ring (scaled by _FoamWidth so shallow ponds stay crystal turquoise!)
                float shoreWave = sin(depthDiff * 10.0 - t * 4.5 + w1 * 4.5) * 0.5 + 0.5;
                float outerRing = smoothstep(_FoamWidth, max(0.02, _FoamWidth * 0.08), depthDiff) * smoothstep(0.36, 0.72, shoreWave);
                float innerContact = smoothstep(max(0.04, _FoamWidth * 0.28), 0.008, depthDiff);
                half foamMask = saturate((half)max(innerContact * 0.85, outerRing * 0.82));
                waterCol = lerp(waterCol, _FoamColor.rgb, foamMask);

                // Soft wave-perturbed normal for gentle specular glints (no harsh white glare bands!)
                float eps = 0.25;
                float wx = wavePattern(posWS.xz + float2(eps, 0.0), t) - w1;
                float wz = wavePattern(posWS.xz + float2(0.0, eps), t) - w1;
                float3 N = normalize(float3(-wx * 1.4, 1.0, -wz * 1.4));
                float3 V = normalize(GetWorldSpaceViewDir(posWS));

                Light mainLight = GetMainLight(TransformWorldToShadowCoord(posWS));
                float3 H = normalize(mainLight.direction + V);
                half glint = pow(saturate(dot(N, H)), 48.0h) * (half)_SparkleStrength * (1.0h - foamMask);
                half fresnel = pow(1.0h - saturate(dot(N, V)), 4.0h) * 0.22h;

                half3 finalCol = waterCol * lerp(0.84h, 1.05h, mainLight.shadowAttenuation)
                               + mainLight.color * glint
                               + half3(0.55, 0.82, 0.96) * fresnel;
                finalCol = MixFog(finalCol, IN.fogFactor);

                half alpha = lerp(0.86h, 0.98h, saturate((half)depthT * 1.5h + foamMask));
                return half4(finalCol, alpha);
            }
            ENDHLSL
        }
    }
    FallBack Off
}
