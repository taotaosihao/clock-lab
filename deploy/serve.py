"""Static file server for the lab: gzip, revalidated caching, only files under the site folder.  serve.py <site> <port>"""
import sys,os,gzip,hashlib,mimetypes,posixpath,urllib.parse
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
ROOT=os.path.realpath(sys.argv[1]); C={}
def load(p):
    k=os.stat(p).st_mtime_ns
    if C.get(p,(0,))[0]!=k:
        b=open(p,'rb').read(); C[p]=(k,b,gzip.compress(b,6) if p.endswith(('.html','.js')) else None,'"%s"'%hashlib.sha256(b).hexdigest()[:20])
    return C[p]
class H(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def do_GET(self,body=True):
        q=posixpath.normpath(urllib.parse.unquote(self.path.split('?')[0].split('#')[0])); q='/diagnose.html' if q=='/' else q; p=os.path.realpath(ROOT+q)
        if not p.startswith(ROOT+os.sep) or not os.path.isfile(p): b=b'Not found\n'; self.send_response(404); self.send_header('Content-Length',str(len(b))); self.end_headers(); body and self.wfile.write(b); return
        _,b,z,tag=load(p)
        if self.headers.get('If-None-Match')==tag: self.send_response(304); self.send_header('ETag',tag); self.end_headers(); return
        gz=z is not None and 'gzip' in self.headers.get('Accept-Encoding',''); b=z if gz else b; t=mimetypes.guess_type(p)[0] or 'application/octet-stream'
        self.send_response(200); self.send_header('Content-Type',t+('; charset=utf-8' if t.startswith('text/') else ''))
        if gz: self.send_header('Content-Encoding','gzip')
        for k,v in(('Content-Length',str(len(b))),('ETag',tag),('Cache-Control','private, no-cache'),('X-Robots-Tag','noindex, nofollow'),('Referrer-Policy','no-referrer'),('X-Content-Type-Options','nosniff'),('Vary','Accept-Encoding')): self.send_header(k,v)
        self.end_headers(); body and self.wfile.write(b)
    def do_HEAD(self): self.do_GET(False)
    def log_message(self,*a): pass
ThreadingHTTPServer(('0.0.0.0',int(sys.argv[2])),H).serve_forever()
