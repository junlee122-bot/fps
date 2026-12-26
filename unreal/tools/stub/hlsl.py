"""jc_build.py 안의 재질 셈(HLSL)을 한 파일로 모은다. check.sh 가 부른다: python3 hlsl.py 결과.hlsl"""
import os,re,sys
HERE=os.path.dirname(os.path.abspath(__file__))
src=open(os.path.join(HERE,'../../JoseonCQB/Content/Python/jc_build.py'),encoding='utf-8').read()
env={}
exec(src[src.index('PHOTO = r"""'):src.index('def lin(v')],env)
pre='''float4 UnpackNormalMap(float4 a){ float2 n=a.xy*2-1; return float4(n, sqrt(saturate(1-dot(n,n))), 1); }
'''
def fn(name,code,args,outs,ret='float3'):
    m=re.search(r'struct (\w+)\s*\{.*?\n?\s*\};?\s*(?=FJ)',code,re.S)
    pre=''
    if m:
        t=m.group(1)+name; pre=m.group(0).replace('struct '+m.group(1),'struct '+t); pre=pre.rstrip(); pre+= '' if pre.endswith(';') else ';'; code=code[m.end():].replace(m.group(1)+' J;',t+' J;')
    a=', '.join(args+['out '+o for o in outs]); return pre+'\n%s %s(%s)\n{\n%s\n}\n'%(ret,name,a,code)
T=lambda n:['Texture2D '+n,'SamplerState '+n+'Sampler']
out=pre
out+=fn('Photo',env['PHOTO'],['float3 P','float3 Nrm','float3 DX','float3 DY','float3 Tint','float3 Axis','float3 Shift']+T('TexA')+T('TexN')+T('TexM')+['float3 Mean','float3 Target','float4 Tune','float4 Map','float3 Grime','float3 Under','float3 UnderCol','float3 Emissive','float Glow'],['float3 OutNormal','float OutRough','float OutAO','float3 OutGlow'])
out+=fn('Photo2',env['PHOTO'].replace("n = normalize(Nrm.xzy)", "n = normalize(Nrm.xzy) * Side"),['float Side','float3 P','float3 Nrm','float3 DX','float3 DY','float3 Tint','float3 Axis','float3 Shift']+T('TexA')+T('TexN')+T('TexM')+['float3 Mean','float3 Target','float4 Tune','float4 Map','float3 Grime','float3 Under','float3 UnderCol','float3 Emissive','float Glow'],['float3 OutNormal','float OutRough','float OutAO','float3 OutGlow'])
out+=fn('Gun',env['GUN'],['float2 UV','float AO','float WearMask','float AltMask']+T('TexA')+T('TexN')+T('TexM')+['float3 Mean','float3 Target','float4 Tune','float4 Wear','float4 Alt','float3 WearRM','float3 Emissive','float Glow','float Metal'],['float3 OutNormal','float OutRough','float OutMetal','float OutAO','float3 OutGlow'])
small=src[src.index('def small_materials'):src.index('# ---------------------------------------------------------------- 단계')]
args={'P':'float3','UV':'float2','Seed':'float','Fade':'float','Col':'float3','Hot':'float','T':'float','Cam':'float3','Rim':'float3','Side':'float','Boost':'float3'}
k=0
for m in re.finditer(r'g\.custom\((NOISE \+ )?("(?:[^"\\]|\\.)*"), (\{.*?\}), F3(?:, \[(.*?)\])?\)',small):
    code=(env['NOISE'] if m.group(1) else '')+eval(m.group(2)); names=re.findall(r'"(\w+)": ',m.group(3)); outs=re.findall(r'\("(\w+)", F(\d)\)',m.group(4) or '')
    k+=1; out+=fn('Small%d'%k,code,[args[n]+' '+n for n in names],[('float' if f=='1' else 'float3')+' '+n for n,f in outs])
leaf=re.search(r'code = ("float4 a = TexA.*?")\n',small); 
out+=fn('Leaf',eval(leaf.group(1))%"UnpackNormalMap(TexN.Sample(TexNSampler, UV)).xyz * float3(1, -1, 1)",['float2 UV','float Side']+T('TexA')+['float3 Boost']+T('TexN'),['float OutMask','float3 OutThrough','float3 OutNormal'])
open(sys.argv[1],'w').write(out+'float4 main():SV_Target{return 0;}'); print('셈',k+4,'개')
