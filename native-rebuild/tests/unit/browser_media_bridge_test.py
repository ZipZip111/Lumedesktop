"""Synthetic WebNowPlaying protocol test; no media is fetched or played."""
import os, socket, struct, base64, subprocess, sys, time
exe=sys.argv[1]
def connect(origin):
 s=socket.create_connection(('127.0.0.1',19173),3)
 s.settimeout(4)
 key=base64.b64encode(os.urandom(16)).decode()
 req=f"GET / HTTP/1.1\r\nHost: localhost:19173\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\nOrigin: {origin}\r\n\r\n"
 s.sendall(req.encode())
 header=b''
 while not header.endswith(b'\r\n\r\n'):
  b=s.recv(1)
  if not b:break
  header+=b
 return s,header
def recv_exact(s,n):
 out=b''
 while len(out)<n:
  chunk=s.recv(n-len(out))
  if not chunk:raise RuntimeError('closed')
  out+=chunk
 return out
def recv_frame(s):
 a,b=recv_exact(s,2);length=b&127
 if length==126:length=struct.unpack('!H',recv_exact(s,2))[0]
 elif length==127:length=struct.unpack('!Q',recv_exact(s,8))[0]
 return recv_exact(s,length)
def send_frame(s,opcode,data):
 mask=os.urandom(4);n=len(data)
 h=bytes([0x80|opcode,0x80|(n if n<126 else 126)])
 if n>=126:h+=struct.pack('!H',n)
 s.sendall(h+mask+bytes(b^mask[i%4] for i,b in enumerate(data)))
with subprocess.Popen([exe],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True) as p:
 try:
  assert p.stdout.readline().strip()=='TEST_READY'
  s,header=connect('https://unrelated.example')
  assert b'101 Switching' not in header,header
  s.close()
  s,header=connect('chrome-extension://jfakgfcdgpghbbefmdfjkbdlibjgnbli')
  assert b'101 Switching' in header,header
  assert b'WNPLIB_REVISION 3' in recv_frame(s)
  fields=['7','VK','Lume Test Track','Test Artist','Test Album','cover','0','30','120','100','0','0','0','0','0','1','1','1','1','0','0','0','0','1','1','1']
  send_frame(s,1,('0 7 '+'|'.join(fields)+'|').encode())
  png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0c0AAAAASUVORK5CYII=')
  send_frame(s,2,struct.pack('<I',7)+png)
  cmds=[recv_frame(s).decode().split() for _ in range(2)]
  assert cmds[0][0]=='7' and cmds[0][2:]==['0','1'],cmds
  assert cmds[1][0]=='7' and cmds[1][2:]==['2','0'],cmds
  s.close()
  output=p.communicate(timeout=14)[0]
  assert p.returncode==0 and 'MEDIA_BRIDGE_PASS' in output,output
  print('PASS: extension-only origin, metadata, cover, pause, next and disconnect')
 finally:
  if p.poll() is None:p.terminate()
