import argparse,json
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
base='https://qxjwdfhvqgsndimszcdp.supabase.co'
parser=argparse.ArgumentParser(description="Read-only API checks for the existing theia-oyun test accounts.")
parser.add_argument("accounts", type=Path)
parser.add_argument("--key-file", type=Path, required=True, help="File containing the test project's publishable key")
args=parser.parse_args()
key=args.key_file.read_text().strip()
accounts=json.loads(args.accounts.read_text())
def req(path,token=None,value=None,method=None):
    headers={'apikey':key,'Content-Type':'application/json'}
    if token: headers['Authorization']='Bearer '+token
    try:
        with urlopen(Request(base+path,headers=headers,data=None if value is None else json.dumps(value).encode(),method=method),timeout=25) as res:
            return res.status,json.loads(res.read() or 'null')
    except HTTPError as e: return e.code,None
rpc='/rest/v1/rpc/persona_basvuru_kayitlari'
root='/rest/v1/karakterler'
pid='43fa69ee-50b4-491c-acb0-777326e1f97a'
assert req(root+'?select=id')[0] in (401,403)
assert req(rpc,value={})[0] in (401,403,404)
print('PASS anonymous',flush=True)
for idx in (0,1,2):
    status,session=req('/auth/v1/token?grant_type=password',value={k:accounts[idx][k] for k in ('email','password')})
    assert status==200,status
    token=session['access_token']; uid=session['user']['id']
    role=req('/rest/v1/profiles?select=rol,is_admin&id=eq.'+uid,token)[1][0]
    status,visible=req(root+'?select=id,durum,kullanici_id,portal_portresi_url',token)
    assert status==200
    assert any(row['id']==pid for row in visible)
    if not role['is_admin']:
        assert all(row['durum']=='tamamlandi' or row['kullanici_id']==uid for row in visible)
    for field in ('*','test_cevaplari','iletisim_tercihi','olusturma_yontemi','yeniden_inceleme_istendi','telefon','created_at'):
        assert req(root+'?id=eq.'+pid+'&select='+field,token)[0]==403,field
    status,rows=req(rpc,token,{'persona_id':pid})
    assert status==200 and bool(rows)==role['is_admin']
    status,own=req(rpc+'?kullanici_id=eq.'+uid,token,{})
    assert status==200 and len(own)==1 and 'test_cevaplari' in own[0] and 'telefon' not in own[0],status
    status,rows=req(rpc,token,{'persona_id':'invalid'})
    assert status==400
    portal=next(row['portal_portresi_url'] for row in visible if row['id']==pid)
    sign='/storage/v1/object/sign/persona-portreleri/'+portal+'.v1-display.webp'
    assert req(sign,token,{'expiresIn':300})[0]==200
    assert req(sign,value={'expiresIn':300})[0] in (400,401,403,404)
    print('PASS',role,'owner status',own[0]['durum'],'visible statuses',sorted(set(x['durum'] for x in visible)),flush=True)
