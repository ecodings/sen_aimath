import json, numpy as np
exec(open('prep.py').read().split("L2 = level")[0].replace("import sys\nSEED3=int(sys.argv[1]) if len(sys.argv)>1 else 5\n",""))
X=[[43,19],[42,19],[42,20],[41,19],[41,21],[45,18],[44,16],[47,18],[47,16],[48,15]]; y=[1]*5+[-1]*5
new=[[41.4, 15.2], [42.3, 16.6], [42.8, 18.1], [43.8, 19.4], [44.3, 20.8], [43.2, 15.5], [43.8, 16.9], [44.8, 18.4], [45.2, 19.7], [46.2, 21.1]]; newy=[1]*5+[-1]*5
w,b,m=svm_line(np.array(X,float),np.array(y));h,bad=margin(w,b,np.array(X,float),np.array(y))
L1=dict(X=X,y=y,new=new,newy=newy,w=w.tolist(),b=float(b),h=float(h),bad=int(bad))
report(L1,'Lv1')
L=json.load(open('real.json'));L['L1']=L1;json.dump(L,open('real.json','w'))
