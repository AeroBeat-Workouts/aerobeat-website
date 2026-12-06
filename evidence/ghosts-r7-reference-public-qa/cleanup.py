# Run on exact assigned Spark-C after stopping the owned unit and copying proofs.
import json,os,pathlib,shutil,socket,subprocess
root=pathlib.Path('/home/derrick/ghosts-r7-reference-qa-6364')
p=json.loads((root/'before-context.json').read_text())
pids=[x['pid'] for x in p['processes']]
profiles=[arg.split('=',1)[1] for x in p['processes'] for arg in x['argv'] if arg.startswith('--user-data-dir=')]
assert socket.gethostname()=='dgx-spark-c'
assert all(not pathlib.Path('/proc',str(pid)).exists() for pid in pids),'Owned PID still live'
assert all(not pathlib.Path(x).exists() for x in profiles),'Owned profile still exists'
listeners=subprocess.check_output(['ss','-ltnp','sport = :37562'],text=True)
assert len(listeners.strip().splitlines())==1,listeners
before=[str(x) for x in root.rglob('*')]
shutil.rmtree(root)
print(json.dumps({'hostname':socket.gethostname(),'ownedPids':pids,'ownedPidsAbsent':True,'profiles':profiles,'profilesAbsent':True,'unit':subprocess.check_output(['systemctl','--user','show','ghosts-r7-reference-qa-6364.service','-p','ActiveState','-p','SubState','-p','MainPID','-p','Result'],text=True),'beforeRemovalEntries':before,'root':str(root),'rootAbsent':not root.exists(),'tmpSocketsRemovedWithOwnedRoot':True,'remotePortEmpty':True,'listeners':listeners},indent=2))
