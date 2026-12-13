"""Решітчаста вежа з двома доступними оглядовими майданчиками.
Висоти 10,65 і 19,60 м відповідають платформам у грі."""
from geometry import *

FRAME='774636'
COAT='ac663d'
CROWN='eb9c4d'
BRACE='452e39'
RUST='8d4a2d'
STONE='bd9473'
TAN='dbb68a'


def truss(c,rows,lower):
    # Чотири звужені ґратчасті опори. Ряди (висота, відступ від осі, півширина).
    for i in range(4):
        with c.at(0,0,0,i*pi/2):
            x0=rows[0][1]
            if lower:
                c.box(x0,-.214,x0,2.139,1.375,2.139,STONE,.185)
                c.box(x0,.526,x0,2.234,.29,2.234,TAN,.129)
                c.box(x0,.888,x0,1.908,.479,1.908,FRAME,.128)
                if c.near:
                    for side in PAIR:
                        c.box(x0+side*.738,1.036,x0+.896,.124,.239,.147,GOLD)
                        c.box(x0+.896,1.036,x0+side*.738,.147,.239,.124,GOLD)
            for j,((h,x,w),(h2,x2,w2)) in enumerate(zip(rows,rows[1:])):
                b=.147 if lower else .108
                if c.near:
                    for k in PAIR:
                        for m in PAIR:
                            c.bar((x+k*w,h,x+m*w),(x2+k*w2,h2,x2+m*w2),b*1.253,
                                  CROWN if k==1 and m==1 else FRAME)
                    c.box(x,h,x,2*w+.245,b,2*w+.245,COAT)
                    for coord in [0,2]:
                        for d in PAIR:
                            def point(a,y,r,k):
                                p=[a+k*r,y,a+d*r]
                                if coord==2:p.reverse()
                                return tuple(p)
                            c.bar(point(x,h,w,-1),point(x2,h2,w2,1),b*.623,BRACE)
                            c.bar(point(x,h,w,1),point(x2,h2,w2,-1),b*.623,COAT)
                    if lower:
                        c.cyl(x+w+.06,h+.039,x+w+.11,.099,.156,LIGHT,Z,6)
                else:
                    c.bar((x-w*.77,h,x-w*.77),(x2-w2*.77,h2,x2-w2*.77),b*2.7,FRAME)
                    c.bar((x+w*.77,h,x+w*.77),(x2+w2*.77,h2,x2+w2*.77),b*2.7,COAT)
                    c.bar((x-w,h,x-w),(x2+w2,h2,x2+w2),b,BRACE)
                    c.bar((x+w,h,x+w),(x2-w2,h2,x2-w2),b,COAT)
                    c.box(x,h,x,2*w+.152,b,2*w+.152,COAT)


def arches(c):
    # Дві дуги зв’язані радіальними розкосами. Між п’ятами можна пробігти.
    for i in range(4):
        with c.at(0,0,0,i*pi/2):
            n=c.n((16,8))
            last=None
            for j in range(n+1):
                a=j*pi/n
                low=(3.729*cos(a),1.218+4.582*sin(a),4.941-.927*sin(a))
                high=(4.379*cos(a),1.269+5.253*sin(a),4.941-.927*sin(a))
                if last:
                    c.bar(last[0],low,.208,FRAME)
                    if c.near:
                        c.bar(last[1],high,.137,CROWN)
                        c.bar(last[0] if j%2 else last[1],high if j%2 else low,.092,BRACE)
                if c.near and j%2==0:
                    c.bar(low,high,.114,COAT)
                    c.cyl(low[0],low[1],low[2]+.16,.099,.083,LIGHT,Z,6)
                last=(low,high)
            c.box(0,6.682,3.862,7.435,.165,.234,FRAME)
            for k in range(c.n((6,3))):
                w=7.06/c.n((6,3))
                x=-3.53+w*k
                c.bar((x,6.696,3.866),(x+w-.216,9.693,3.385),.102,COAT)
                if c.near:c.bar((x+w,6.696,3.866),(x+.216,9.693,3.385),.082,BRACE)
            c.box(0,6.217,4.05,.427,1.112,.442,GOLD)
            if c.near:
                for j in range(4):c.box(0,7.209+.637*j,3.792-.103*j,6.899-j*.121,.063,.133,COAT)


def balcony(c,size,top,first):
    c.box(0,top-.489,0,size-.319,.709,size-.319,FRAME,.251)
    c.box(0,top-.807,0,size-.131,.149,size-.131,BRACE,.123)
    c.box(0,top-.152,0,size,.298,size,COAT,.08)
    c.box(0,top-.056,0,size,.112,size,TAN)
    # Виїзний майданчик другого стрибка з відкритим краєм.
    if first:
        c.box(5.589,top-.156,0,2.045,.312,3.167,FRAME)
        c.box(5.604,top-.069,0,1.951,.138,3.139,TAN)
        for z in PAIR:
            c.bar((3.694,top-2.001,z*2.767),(6.403,top-.295,z*1.347),.187,FRAME)
            c.bar((4.712,top+.701,z*1.566),(6.589,top+.701,z*1.566),.085,GOLD)
            for x in (4.726,6.581):c.box(x,top+.391,z*1.557,.104,.796,.104,FRAME)
    for i in range(4):
        with c.at(0,0,0,i*pi/2):
            z=size*.5
            n=10 if first else 6
            b=size/n
            gap=1.625 if i==1 and first else 1.516 if i==(0 if first else 1) else 0
            c.box(0,top-.481,z-.129,size-.215,.266,.103,BRACE)
            if c.near:
                for k in range(n):
                    x=-z+b*(k+.5)
                    c.box(x,top-.484,z-.033,b*.714,.172,.143,LIGHT)
                    c.box(x,top-.813,z-.158,b*.549,.489,.483,COAT)
                    c.bar((x-.093,top-1.024,z-.263),(x-.093,top-2.117,z-1.131),.126,FRAME)
            for side in PAIR:
                w=z-gap
                c.box(side*(z+gap)/2,top+.722,z-.08,w,.091,.119,CROWN)
                if c.near:c.box(side*(z+gap)/2,top+.318,z-.08,w,.049,.079,FRAME)
                for k in range(c.n((4,2))):
                    x=side*(z-.084-w*k/c.n((3,1)))
                    c.box(x,top+.361,z-.091,.078,.737,.09,FRAME)
                if c.near:c.cyl(side*(z-.123),top+.824,z-.13,.132,.231,LIGHT,n=7)


def needle(c):
    for i in range(4):
        with c.at(0,0,0,i*pi/2):
            c.bar((.813,19.584,.813),(.231,24.301,.231),.135,FRAME)
            if c.near:
                for j in range(5):
                    w=.815-.117*j
                    h=19.602+.932*j
                    c.bar((w,h,w),(.117-w,h+.931,w-.117),.067,COAT)
                    c.bar((-w,h,w),(w-.117,h+.931,w-.117),.071,CROWN)
                    c.box(0,h,w,w*2,.087,.095,FRAME)
            else:c.bar((.813,19.584,.813),(-.231,24.301,-.231),.128,CROWN)
    c.cyl(0,23.923,0,.607,.116,FRAME,n=8)
    c.cyl(0,24.151,0,.486,.375,LIGHT,n=8)
    c.cyl(0,24.413,0,.559,.183,COAT,n=8)
    c.cyl(0,25.279,0,.149,2.055,BRACE,n=(8,5),r2=.069)
    for j,k in enumerate(['1757b1',WHITE,RUBY]):
        c.box(.318+j*.471,25.53,0,.482,.806,.074,k)


def eiffel(c):
    lower=[(.938,4.783,.729),(2.866,4.424,.692),(4.784,4.012,.629),
           (6.636,3.716,.536),(8.252,3.462,.491),(9.992,3.256,.437)]
    upper=[(10.646,3.253,.409),(12.687,2.735,.378),(14.678,2.314,.326),
           (16.71,1.954,.276),(18.963,1.711,.204)]
    truss(c,lower,True)
    arches(c)
    balcony(c,9.5,10.65,True)
    truss(c,upper,False)
    for i in range(4):
        with c.at(0,0,0,i*pi/2):
            c.bar((-2.506,13.805,2.51),(2.506,13.805,2.51),.111,COAT)
            c.bar((-1.937,16.801,1.959),(1.937,16.801,1.959),.109,COAT)
            for s in PAIR:
                c.bar((s*2.527,13.809,2.502),(-s*1.903,16.802,1.953),.103,FRAME)
                if c.near:c.bar((s*1.925,16.812,1.956),(-s*1.74,18.897,1.725),.091,CROWN)
    balcony(c,5.5,19.6,False)
    needle(c)
