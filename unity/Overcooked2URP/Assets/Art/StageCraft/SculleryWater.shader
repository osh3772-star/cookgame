Shader "Overcooked/SculleryWater"
{
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent" }
        Pass
        {
            Tags { "LightMode"="SRPDefaultUnlit" }
            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; };
            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                half3 normalWS : TEXCOORD1;
                float height : TEXCOORD2;
                half fog : TEXCOORD3;
            };

            Varyings Vert(Attributes input)
            {
                Varyings o;
                o.positionWS = TransformObjectToWorld(input.positionOS.xyz);
                o.positionCS = TransformWorldToHClip(o.positionWS);
                o.normalWS = TransformObjectToWorldNormal(input.normalOS);
                o.height = input.positionOS.y;
                o.fog = ComputeFogFactor(o.positionCS.z);
                return o;
            }

            half4 Frag(Varyings input) : SV_Target
            {
                half3 n = normalize(input.normalWS);
                half3 view = GetWorldSpaceNormalizeViewDir(input.positionWS);
                half rim = 1.0h - saturate(dot(n, view));
                half highlight = saturate(dot(n, normalize(half3(-0.5h, 0.7h, 0.6h))));
                half band = smoothstep(0.25h, 0.94h, sin(input.height * 36.0 + _Time.y * 24.0));
                half3 water = lerp(half3(0.035h, 0.53h, 0.76h), half3(0.71h, 0.97h, 1.0h),
                                   saturate(0.7h * rim + 0.38h * highlight + 0.32h * band));
                return half4(MixFog(water, input.fog), 0.70h + rim * 0.22h);
            }
            ENDHLSL
        }
    }
}
