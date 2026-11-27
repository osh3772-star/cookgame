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

            // Fast crisp stylized Voronoi caustic web for shallow crystal-turquoise lagoon water!
            float voronoiEdge(float2 p)
            {
                float2 n = floor(p);
                float2 f = frac(p);
                float md1 = 8.0;
                float md2 = 8.0;
                [unroll]
                for (int j = -1; j <= 1; j++)
                {
                    [unroll]
                    for (int i = -1; i <= 1; i++)
                    {
                        float2 g = float2(i, j);
                        float h = hash21(n + g);
                        float2 o = 0.5 + 0.36 * sin(float2(h * 6.2831, h * 4.71 + 1.57) + _Time.y * 0.75);
                        float2 r = g + o - f;
                        float d = dot(r, r);
                        if (d < md1) { md2 = md1; md1 = d; }
                        else if (d < md2) { md2 = d; }
                    }
                }
                return sqrt(md2) - sqrt(md1);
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

                // Dual-layer stylized wave ripples, distance+depth-faded Voronoi underwater caustics & Wind-Waker crests!
                float w1 = wavePattern(posWS.xz, t);
                float w2 = wavePattern(posWS.xz * 1.65 + float2(5.2, -3.1), -t * 0.8);
                float caustEdge = voronoiEdge(posWS.xz * 0.65 + float2(t * 0.22, -t * 0.16));
                half causticWeb = smoothstep(0.20h, 0.02h, (half)caustEdge);
                half shallowBoost = 1.0h - (half)smoothstep(0.0, 0.78, depthT);
                half distFade = 1.0h - (half)smoothstep(24.0, 68.0, IN.screenPos.w);
                waterCol += half3(0.22, 0.32, 0.34) * causticWeb * (0.07h + 0.58h * shallowBoost) * (0.28h + 0.72h * distFade);
                half softRipple = smoothstep(0.58, 0.84, (half)(w1 * 0.55 + w2 * 0.45));
                waterCol += half3(0.07, 0.13, 0.17) * softRipple;

                // Subtle painted open-ocean Wind-Waker wave crest arcs (crisp even from overview!)
                float crestWave = vnoise(posWS.xz * float2(0.14, 0.36) + float2(t * 0.30, -t * 0.14));
                float crestBreak = vnoise(posWS.xz * 0.28 - float2(t * 0.12, t * 0.20));
                half openCrest = smoothstep(0.74, 0.86, (half)(crestWave * 0.72 + crestBreak * 0.28)) * (half)smoothstep(0.22, 0.85, depthT);
                waterCol = lerp(waterCol, _FoamColor.rgb, openCrest * 0.26h);

                // Dual concentric animated stylized shoreline surf rings (lapping gently around every coast & sandbar!)
                float shoreWave1 = sin(depthDiff * 11.0 - t * 4.2 + w1 * 4.0) * 0.5 + 0.5;
                float outerRing = smoothstep(_FoamWidth * 1.25, max(0.02, _FoamWidth * 0.10), depthDiff) * smoothstep(0.46, 0.78, shoreWave1);
                float innerContact = smoothstep(max(0.035, _FoamWidth * 0.22), 0.006, depthDiff);
                half foamMask = saturate((half)max(innerContact * 0.92, outerRing * 0.78));
                waterCol = lerp(waterCol, _FoamColor.rgb, foamMask);

                // Soft wave-perturbed normal for gentle specular glints (no harsh white glare!)
                float eps = 0.25;
                float wx = wavePattern(posWS.xz + float2(eps, 0.0), t) - w1;
                float wz = wavePattern(posWS.xz + float2(0.0, eps), t) - w1;
                float3 N = normalize(float3(-wx * 1.5, 1.0, -wz * 1.5));
                float3 V = normalize(GetWorldSpaceViewDir(posWS));

                Light mainLight = GetMainLight(TransformWorldToShadowCoord(posWS));
                float3 H = normalize(mainLight.direction + V);
                half glint = pow(saturate(dot(N, H)), 56.0h) * (half)_SparkleStrength * (1.0h - foamMask);
                half fresnel = pow(1.0h - saturate(dot(N, V)), 3.6h) * 0.24h;

                half3 finalCol = waterCol * lerp(0.84h, 1.02h, mainLight.shadowAttenuation)
                               + (mainLight.color * 0.75h) * glint
                               + half3(0.48, 0.78, 0.96) * fresnel;
                finalCol = MixFog(finalCol, IN.fogFactor);

                half alpha = lerp(0.86h, 0.98h, saturate((half)depthT * 1.5h + foamMask));
                return half4(finalCol, alpha);
            }
            ENDHLSL
        }
    }
    FallBack Off
}
