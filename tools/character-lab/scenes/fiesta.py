"""Фестивальна сцена на колесах із гітарою, бубнами та квітами."""
from geometry import *

WINE, PINK, INDIGO='8a1537','ff4b78','603893'
TEAL='0a8c91'


def cartwheels(c):
    c.cyl(0,0,0,.063,2.232,IRON,X,(10,6))
    for d in PAIR:
        c.ring(d*1.029,0,0,.426,.073,BEAM,X,(18,10),(6,4))
        c.ring(d*1.091,0,0,.417,.036,GOLD,X,(16,8),(5,4))
        for j in range(c.n((6,4))):
            with c.at(d*1.029,0,0,j*pi/c.n((6,4)),X):c.box(0,0,0,.079,.84,.061,TEAL)
        c.cyl(d*1.082,0,0,.141,.227,BIRCH,X,(12,7))
        c.cyl(d*1.212,0,0,.079,.058,LIGHT,X,(10,6))


def cart(c):
    c.box(0,.872,0,1.909,.531,3.271,WINE,.109)
    c.box(0,1.143,0,2.109,.158,3.313,BIRCH,.096)
    c.box(0,1.28,0,2.031,.125,3.226,RUBY,.127)
    c.box(0,.634,0,1.969,.143,3.345,TEAL,.086)
    if c.near:
        for j in range(8):c.box(-.874+j*.247,1.349,0,.231,.062,3.12,'f99c42' if j%2 else WHEAT)
    for d in PAIR:
        c.box(.953*d,.986,0,.11,.286,3.07,RUBY)
        for i in range(-4,5):
            with c.at(.998*d,.961,i*.344,pi/4,X):
                c.box(0,0,0,.094,.177,.177,GOLD if i%2 else WHITE)
        for s in PAIR:
            x,z=.966*d,1.464*s
            c.cyl(x,1.842,z,.052,2.321,BEAM,n=(9,6))
            c.cyl(x,2.546,z,.112,.129,GOLD,n=(8,6))
            c.cyl(x,2.984,z,.131,.136,TEAL,n=(8,6))
            c.oval(x,2.773,z,.176,.206,.176,LIGHT,(10,6),(6,4))
            if c.near:
                for i in range(3):c.cyl(x,1.252+.395*i,z,.096,.068,GOLD,n=8)
        c.bar((d*.993,1.637,-1.45),(d*.993,1.637,1.459),.094,TEAL)
        # Вінок на борту.
        for j in range(5):
            with c.at(d*1.021,1.613,(j-2)*.482,pi/2*d):
                c.cyl(0,0,0,.133,.169,[PINK,INDIGO,RUBY,TEAL,RUBY][j],Z,(9,5))
                if c.near:
                    for k in range(5):
                        a=tau*k/5
                        c.cyl(.134*cos(a),.134*sin(a),.069,.094,.113,[PINK,INDIGO,RUBY,TEAL,RUBY][j],Z,7)
                c.cyl(0,0,.136,.092,.096,GOLD,Z,(8,6))
    # Два урочисті барабани з натягнутими шнурами.
    for d in PAIR:
        z=d*1.191
        c.cyl(0,1.872,z,.459,.787,INDIGO if d>0 else TEAL,X,(16,8))
        for s in PAIR:
            c.cyl(s*.403,1.872,z,.482,.096,GOLD,X,(16,8))
            c.cyl(s*.461,1.872,z,.416,.056,WHITE,X,(16,8))
        if c.near:
            for i in range(12):
                a=i*tau/12
                u,v=.464*cos(a),.464*sin(a)
                c.rod((-.362,1.872+u,z+v),(.36,1.872+u,z+v),.018,WHITE,5)
    # Сценічний інструмент з обох боків видно під час руху.
    for d in PAIR:
        with c.at(d*.352,1.949,0,d*pi/2):
            c.oval(0,.029,0,.534,.601,.162,PLANK,(15,8),(8,5))
            c.oval(0,.651,0,.436,.414,.16,BIRCH,(15,8),(8,5))
            c.oval(0,.031,.092,.47,.552,.119,WHEAT,(14,8),(8,5))
            c.cyl(0,.326,.219,.209,.118,BEAM,Z,(16,8))
            c.ring(0,.328,.277,.189,.026,GOLD,Z,(18,9),(5,3))
            c.box(0,1.284,.118,.185,1.452,.163,BEAM,.055)
            c.box(0,2.069,.109,.264,.416,.152,BIRCH,.059)
            c.box(0,-.137,.254,.474,.143,.105,BEAM)
            if c.near:
                for i in (-1,0,1):
                    c.bar((.049*i,-.153,.304),(.043*i,2.159,.247),.013,WHITE)
                    c.cyl(0,2.064+i*.108,.137,.033,.412,GOLD,X,7)
                for k in range(8):c.box(0,.761+k*.132,.206,.234,.024,.042,COPPER)
    for d in PAIR:
        c.cyl(0,2.713,d*.828,.059,2.744,TEAL,n=(8,5))
        c.cyl(0,4.145,d*.828,.111,.142,LIGHT,n=(8,5))
        with c.at(0,3.732,d*.818,.431*d):
            c.panel([(0,-.296),(.876,-.242),(.689,.003),(.878,.296),(0,.32)],0,.048,RUBY if d>0 else PINK)
            c.box(.347,0,0,.281,.261,.071,GOLD,.029)
