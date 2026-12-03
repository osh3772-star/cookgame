Shader "Overcooked/HighClouds"
{
    Properties { _MainTex("Painted cloud banks", 2D) = "white" {} }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
        Pass
        {
            Tags { "LightMode"="SRPDefaultUnlit" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            struct Attributes { float4 positionOS : POSITION; };
            struct Varyings { float4 positionCS : SV_POSITION; float2 uv : TEXCOORD0; };
            Varyings Vert(Attributes input)
            {
                Varyings output;
                float3 world = TransformObjectToWorld(input.positionOS.xyz);
                output.positionCS = TransformWorldToHClip(world);
                output.uv = world.xz / float2(24.0, 20.0) + float2(.34, .57);
                return output;
            }
            half4 Frag(Varyings input) : SV_Target
            {
                float2 drift = _Time.y * float2(.0013, -.0005);
                return half4(SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, input.uv + drift).rgb, 1);
            }
            ENDHLSL
        }
    }
}