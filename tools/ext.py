import re,sys
h=open(sys.argv[1]).read();s=re.findall(r'<script>(.*?)</script>',h,re.S);open(sys.argv[2],'w').write(max(s,key=len))
