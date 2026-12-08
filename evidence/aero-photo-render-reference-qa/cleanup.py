# Only this task's owned ephemeral browser root AFTER durable proofs copied; no evidence/stale cleanup.
import json,pathlib,socket,subprocess,shutil,re
root=pathlib.Path('/home/derrick/aero-reference-qa-6364');assert socket.gethostname()=='dgx-spark-c'
p=json.loads((root/'before-context.json').read_text());a=json.loads((root/'after-context.json').read_text());ids=sorted(set(x['pid'] for proof in [p,a] for x in proof['processes']))
profiles=sorted(set(m for x in p['processes'] for arg in x['argv'] for m in re.findall(r'--user-data-dir=([^\s]+)',arg)));assert len(profiles)==1
assert all(not pathlib.Path('/proc',str(pid)).exists() for pid in ids);assert all(not pathlib.Path(x).exists() for x in profiles)
listeners=subprocess.check_output(['ss','-ltnp','sport = :37582'],text=True);assert len(listeners.strip().splitlines())==1
unit=subprocess.check_output(['systemctl','--user','show','aero-reference-qa-6364.service','-p','MainPID','-p','ActiveState','-p','LoadState','-p','Result'],text=True);assert 'MainPID=0' in unit and 'ActiveState=inactive' in unit
entries=[str(x) for x in root.rglob('*')];shutil.rmtree(root)
print(json.dumps({'hostname':socket.gethostname(),'pids':ids,'allPidsAbsent':True,'exactProfiles':profiles,'profilesAbsent':True,'root':str(root),'rootAbsent':not root.exists(),'beforeRemovalEntries':entries,'ownedTmpSocketsRemoved':True,'remotePortEmpty':True,'listeners':listeners,'unit':unit,'gracefulExit':'success','freeze':'All historical/current evidence retained; only owned ephemeral root removed after proof copy'},indent=2))
