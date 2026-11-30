import sys,numpy as np,cv2
from ultralytics import SAM
m=SAM("sam2.1_b.pt")
# coords in fraction of image; boxes + pos/neg points; union of parts minus negatives
J={
 "jerome":[dict(box=(.32,.12,1,1),pos=[(.65,.22),(.55,.48),(.8,.85),(.9,.5),(.36,.44)],neg=[(.3,.6),(.1,.45),(.3,.15)])],
 "thomas":[dict(box=(.26,.03,1,1),pos=[(.62,.5),(.5,.35),(.48,.12),(.63,.2),(.4,.57),(.85,.35),(.31,.6)],neg=[(.2,.35),(.15,.8),(.95,.1)])],
 "massys2":[dict(box=(0,.15,1,.85),pos=[(.25,.42),(.36,.28),(.8,.5),(.72,.3),(.33,.55)],neg=[(.05,.05),(.5,.05)])],
 "leonardo":[dict(box=(.16,.12,.85,1),pos=[(.38,.3),(.75,.35),(.4,.6),(.3,.65),(.76,.22)],neg=[(.05,.1),(.9,.1),(.9,.9)])],
 "babel":[dict(box=(.17,.0,.83,.8),pos=[(.4,.5),(.6,.3),(.5,.05),(.6,.6),(.35,.7)],neg=[(.1,.2),(.1,.5),(.95,.6)])],
 "pacioli":[dict(box=(.12,.43,.4,.83),pos=[(.23,.61),(.33,.55),(.25,.53)],neg=[(.05,.3),(.1,.9),(.24,.75)])],
}
for k in (sys.argv[1:] or J):
    im=cv2.imread(f"../src/{k}.jpg");h,w=im.shape[:2];M=np.zeros((h,w),bool)
    for j in J[k]:
        b=[j["box"][0]*w,j["box"][1]*h,j["box"][2]*w,j["box"][3]*h]
        pts=[[x*w,y*h] for x,y in j["pos"]+j["neg"]];lab=[1]*len(j["pos"])+[0]*len(j["neg"])
        r=m.predict(im,bboxes=[b],points=[pts],labels=[lab],verbose=False)[0]
        M|=r.masks.data[0].cpu().numpy().astype(bool)
    cv2.imwrite(f"../src/{k}_m.png",M.astype(np.uint8)*255)
    o=im.copy();o[~M]=(220,200,60);o=cv2.resize(o,(700,int(700*h/w)));cv2.imwrite(f"../src/{k}_o.jpg",o)
