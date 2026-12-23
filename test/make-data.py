# 生成测试用的文本，内容是随机拼的句子，写进 test/data/。种子固定，每次生成的都一样。
import random, os
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'); os.makedirs(out, exist_ok=True); random.seed(7)
def w(name, b): open(os.path.join(out, name), 'wb').write(b)
D='零一二三四五六七八九'
def cn(n):
    if n<10: return D[n]
    s=''; u=['','十','百','千']; ds=list(map(int,str(n))); z=False
    for i,d in enumerate(ds):
        p=len(ds)-1-i
        if d==0: z=True; continue
        if z and s: s+='零'
        z=False; s+=D[d]+u[p]
    return s[1:] if s.startswith('一十') else s
W1='他她我众人少年老者城主夜色长街灯火风雪刀光剑影山河江湖故人旧事酒馆马蹄月光城墙钟声脚步声书信地图远处近处'
W2='缓缓慢慢忽然终于仍旧依然渐渐默默轻轻'
W3='走过望向听见想起握住放下推开点燃收起看见说起记得'
def clause(k): return ''.join(random.choice(W1) for _ in range(k))+random.choice(['缓缓','忽然','终于','仍旧','默默'])+random.choice(['走过','望向','听见','想起','握住','放下','推开'])+random.choice(['长街','灯火','那封信','旧城','远山','江面'])
def para():
    s='，'.join(clause(random.randint(2,9)) for _ in range(random.randint(1,6)))+random.choice(['。','。','！','？','……'])
    if random.random()<.18: s='“'+s[:-1]+'。”他说道，手机上显示着 '+random.choice(['2024-05-17','iPhone 15 Pro','Hello, world','No Signal','v2.0.1','DNA'])+' 几个字。'
    return s
# 大部头：1400 章、9 卷、GB18030、\r\n
L=[]; c=0
L+=['《风雪长街》','作者：测试数据','']
for v in range(1,10):
    L+=['','第%s卷 %s'%(cn(v),clause(1)[:6]),'']
    for _ in range(156):
        c+=1; L+=['第%s章 %s'%(cn(c),clause(1)[:7]),'']
        n=0
        while n<3300:
            p=para(); n+=len(p); L.append('　　'+p)
        L.append('')
t='\r\n'.join(L); w('big_gb18030.txt', t.encode('gb18030')); w('huge.txt', t.encode('gb18030') * 3); w('big_utf8.txt', t.encode('utf-8'))
print('big', len(t), '字', c, '章')
s='第一章 雪夜\n　　风雪之中，他忽然想起那年的长街，也想起她说过的话。\n　　“你来了。”她说。\n第二章 旧城\n　　这一次他没有回头，只是把信收进了怀里。\n'*3
tr='第一章 雪夜\n　　風雪之中，他忽然想起那年的長街，也想起她說過的話。\n　　「你來了。」她說。\n第二章 舊城\n　　這一次他沒有回頭，只是把信收進了懷裡。\n'*3
w('enc_gbk.txt', s.encode('gbk')); w('enc_big5.txt', tr.encode('big5')); w('enc_utf8bom.txt', b'\xef\xbb\xbf'+s.encode('utf-8'))
w('enc_u16le_bom.txt', b'\xff\xfe'+s.encode('utf-16-le')); w('enc_u16be_bom.txt', b'\xfe\xff'+s.encode('utf-16-be'))
w('enc_u16le.txt', s.encode('utf-16-le')); w('enc_u16be.txt', s.encode('utf-16-be'))
w('enc_trad_gbk.txt', tr.encode('gbk')); w('enc_short_gbk.txt', '你好，这是一个很短的文件。'.encode('gbk'))
b=bytearray((s*20).encode('utf-8')); b[1000]=0xff; b[3001]=0xc0; w('enc_utf8_broken.txt', bytes(b))
w('enc_ascii_head_gbk.txt', ('Title: test\nAuthor: nobody\nURL: http://example.com/\n'*30+s).encode('gbk'))
