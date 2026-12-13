"""Одинадцять костюмів кампанії, у метрах. З кореня проєкту
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/character-lab/build_world_cast.py
Після -- можна вибрати країни, наприклад -- PRT SWE.
"""
from pathlib import Path
from math import sin, cos, pi, tau
import runpy
import sys
import bpy
from mathutils import Vector

LAB = Path(__file__).resolve().parent
kit = runpy.run_path(str(LAB / 'build_king.py'))
King, cast, OUT = kit['King'], kit['cast'], kit['OUT']
INK, SOLE, IVORY, GOLD, BRASS, SUN, RED, JADE = (
    '182139', '101826', 'fff3d4', 'ffb421', 'b66625', 'ffe394', 'd92b39', '30e1bf')
HEAD, T = 'head', 'torso'
SIDES = (16, 12, 7)
SMALL = (8, 6, 4)
FINE = (7, 5, 0)
LEVELS = (5, 4, 3)

# Код — назва файлу, шкіра, тінь, волосся, очі, тканина, оздоба,
# кант, штани, ширина грудей і живота, глибина, нижня щелепа.
CHARACTERS = {
    'POL': ('frost',   '97ebff','4384cf','bdedff','00acee','1260ac','412d86','f3cd57','143570', .435,.34,.291,.212),
    'TUR': ('pasha',   '90bf77','488569','342133','ff681e','0f8e98','c02343','ffbd32','3b2449', .434,.444,.386,.239),
    'DEU': ('baron',   '83afb0','466474','273342','ff6d17','495477','243051','eb8234','343558', .47,.38,.32,.25),
    'FRA': ('chef',    '95d767','48a073','46213c','ff7936','ffefd0','db263e','ffad37','254570', .435,.45,.421,.21),
    'ESP': ('torero',  'c37553','773843','25172a','ff3926','d51b43','2f1549','ffc023','322047', .431,.31,.272,.24),
    'PRT': ('captain', '4ac8b5','236479','203556','f94c54','195889','e83045','efad35','263356', .42,.363,.317,.22),
    'ITA': ('caesar',  '9dc276','4b8868','392437','ff512a','bc6a31','a91e37','ffc33a','752531', .463,.349,.304,.27),
    'SWE': ('jarl',    '86d5ec','387dac','ecfaff','2adeff','325993','583f61','f5ad47','30345c', .479,.4,.324,.266),
    'EGY': ('pharaoh', '83bd9e','257879','172446','1ff7f0','fff0c1','143673','ffba28','e3b574', .404,.31,.254,.184),
    'JPN': ('sumo',    'e49c88','a7464e','211e38','ffbd3e','3a2a57','bb1838','f9aa3b','2d2545', .468,.497,.451,.262),
    'CHN': ('emperor', 'd0804e','924139','2b2034','ffd041','126756','b71d2e','ffc13c','3d2337', .434,.377,.318,.216),
}


class Guardian(King):
    def __init__(self, country, lod):
        super().__init__(lod)
        self.id = country
        (_,self.skin,self.shade,self.hair,self.iris,self.coat,self.sash,self.trim,
         self.pants,self.chest,self.waist,self.depth,self.jaw) = CHARACTERS[country]
        self.front = self.depth + .04

    def pipe(self, path, color, joint, sides=(8,6,4)):
        """Звужена трубка вздовж ламаної. Кільця слідують за дотичною
        без стрибків орієнтації на завитках, кісках та складках."""
        n = self.tier(sides)
        if not n:
            return
        points = [Vector(p[:3]) for p in path]
        root = len(self.v)
        axis = Vector((0,1,0))
        for k, point in enumerate(points):
            tangent = (points[min(k+1,len(path)-1)]-points[max(0,k-1)]).normalized()
            if abs(axis.dot(tangent)) > .985:
                axis = Vector((1,0,0)) if abs(tangent.x) < .7 else Vector((0,0,1))
            right = tangent.cross(axis).normalized()
            axis = right.cross(tangent).normalized()
            r = path[k][3]
            for i in range(n):
                a = tau*i/n
                self.vertex(tuple(point + r*(cos(a)*axis + sin(a)*right)),color,joint,.91+.09*sin(a))
                if k:
                    p = root+(k-1)*n
                    j = (i+1)%n
                    self.f.append((p+i,p+j,p+j+n,p+i+n))
        self.f.extend((tuple(reversed(range(root,root+n))),tuple(range(len(self.v)-n,len(self.v)))))

    def medallion(self,x,y,z,r,color,base=GOLD,joint=T):
        self.oval((x,y,z),(r,.034,r),base,joint, (12,9,5),(5,4,3))
        self.oval((x,y+.025,z),(.68*r,.025,.68*r),color,joint,(10,8,5),(5,4,3))
        self.oval((x-.22*r,y+.045,z+.26*r),(.1*r,.009,.12*r),IVORY,joint,(7,5,0),(4,3,0))

    def face(self):
        id = self.id
        broad = id in ('ESP','JPN','SWE')
        d = .284 if broad else .261
        w = .304 if broad else .276
        j = self.jaw
        self.rings([(0,.063,1.608,j*.56,.129,.56),(0,.068,1.657,j,.196),
                    (0,.056,1.724,j+.015,.218),(0,.025,1.812,w,.248),
                    (0,.004,1.897,w,d),(0,-.013,1.998,w*.966,.249),
                    (0,-.014,2.067,w*.867,.224),(0,-.018,2.127,.15,.142)],self.skin,HEAD,
                   (24,16,10),.73 if broad or id=='ITA' else .91,(range(8),[0,1,2,3,5,6,7],[0,2,4,5,7]))
        self.oval((0,-.086,1.964),(w+.011,.232,.218),self.hair,HEAD,(18,12,8),(9,6,4))
        for s in (-1,1):
            self.oval((s*(w+.006),0,1.839),(.06,.069,.083),self.skin,HEAD,SMALL,LEVELS)
            self.oval((s*(w+.026),.051,1.843),(.035,.024,.044),self.shade,HEAD,FINE,LEVELS)
            self.oval((s*(w-.019),-.002,1.967),(.056,.095,.102),self.hair,HEAD,SMALL,LEVELS)
            if id in ('PRT','ESP','EGY','CHN'):
                self.oval((s*(w+.022),.038,1.769),(.034,.031,.046),GOLD,HEAD,FINE,LEVELS)
            # Зрізи вилиць та повіки обрамлюють асиметричний погляд.
            x = s*(.116 if broad else .108)
            y = d-.018
            self.oval((s*.169,.196,1.806),(.091,.059,.058),self.skin,HEAD,FINE,LEVELS)
            self.oval((x,y-.015,1.897),(.108,.053,.106),self.shade,HEAD,SMALL,LEVELS)
            if (id=='PRT' and s==-1) or (id=='DEU' and s==1):
                continue
            r = .085 + (.012 if s == -1 and id in ('FRA','DEU','JPN') else 0)
            self.oval((x,y+.006,1.906),(.093,.066,r),IVORY,HEAD,(14,10,5),(8,5,4))
            self.oval((x-.014*s,y+.062,1.899),(.052,.026,.057),self.iris,HEAD,(10,8,5),LEVELS)
            self.oval((x-.014*s,y+.081,1.899),(.028,.017,.041),INK,HEAD,(10,6,4),(5,4,3))
            self.oval((x-.014*s-.012,y+.095,1.92),(.012,.009,.016),'ffffff',HEAD,FINE,(5,3,0))
            slope = .031 if id!='FRA' or s==1 else -.012
            self.patch([(s*x, z+slope*(x-.06)*5) for x,z in
                       [(.009,1.985),(.058,1.942),(.184,1.962),(.235,2.016),(.148,2.005),(.046,1.999)]],
                       y+.032,.069,self.hair,HEAD)
        if id != 'ESP':
            self.oval((0,.272,1.738),(.132 if broad else .112,.033,.061),'3d172e',HEAD,(14,10,5),LEVELS)
            self.oval((0,.299,1.712),(.063,.012,.022),'db526c',HEAD,FINE,(5,3,0))
            for s in (-1,1):
                self.bar((s*.061,.302,1.767 if id!='JPN' else 1.71),(.043,.029,.041),IVORY,HEAD,.005*s)
            self.oval((0,.282,1.831),(.058,.048,.042),self.skin,HEAD,SMALL,LEVELS)
            if id in ('PRT','SWE','CHN','ITA','FRA','DEU'):
                for s in (-1,1):
                    end = 1.825 if id in ('FRA','ITA','DEU') else 1.691
                    self.pipe([(0,.309,1.799,.023),(.059*s,.31,1.791,.051),
                               (.147*s,.288,1.769,.044),(.209*s,.258,end,.025),
                               (.236*s,.218,end+.038,.006)],self.hair,HEAD)
        if id in ('SWE','PRT','CHN'):
            stop = {'SWE':1.32,'PRT':1.427,'CHN':1.27}[id]
            self.rings([(0,.385,stop,.044,.031),(0,.357,1.471,.118,.074),(0,.292,1.596,.208,.107),
                        (0,.16,1.709,.234,.134),(0,.107,1.776,.219,.12)],self.hair,HEAD,(16,12,6),.82)
            for s in (-1,1):
                self.pipe([(.239*s,.109,1.857,.057),(.242*s,.154,1.72,.079),(.15*s,.26,1.59,.094),
                           (.102*s,.368,stop+.029,.013)],self.hair,HEAD)
                if id=='SWE':
                    for i in range(self.tier((5,4,2))):
                        self.oval((s*(.164+i*.009),.33-.01*i,1.68-i*.061),
                                  (.052,.057,.062),'c6e4ff',HEAD,SMALL,(5,4,3),lean=(-1)**i*.025)
                    self.band((s*.209,.286,1.402),(.067,.07,.033),GOLD,HEAD,SMALL)
                    self.oval((s*.21,.289,1.341),(.052,.051,.07),IVORY,HEAD,SMALL,LEVELS)

    def hair_and_hat(self):
        getattr(self, 'hat_'+self.id)()

    def crystal(self,x,y,z,width,height,lean,joint=HEAD):
        # Різні площини забарвлені при створенні моделі. Без прозорості і сортування граней.
        a = len(self.v)
        n = self.tier((6,5,4))
        for layer in (0,1):
            for i in range(n):
                t = i*tau/n
                k = (.71 if not layer else 1)*width
                self.vertex((x+cos(t)*k+layer*lean*.44,y+sin(t)*k,z+layer*height*.395),
                            '5bd7ff' if layer else '1061ca',joint,.71+.29*(i%2))
        self.vertex((x+lean,y,z+height),'edffff',joint)
        for i in range(n):
            j=(i+1)%n
            self.f.extend([(a+i,a+j,a+n+j,a+n+i),(a+n+i,a+n+j,a+n*2)])
        self.f.append(tuple(reversed(range(a,a+n))))

    def hat_POL(self):
        # Ламаний силует із високим центральним кристалом і нижчими бічними зубцями.
        self.rings([(0,.004,2.035,.316,.291),(0,0,2.111,.342,.336),(0,-.013,2.242,.251,.248),
                    (0,-.018,2.302,.112,.104)],'2764df',HEAD,SIDES)
        self.band((0,.003,2.073),(.337,.335,.059),self.trim,HEAD,SIDES)
        self.band((0,.003,2.114),(.347,.344,.019),'acfbff',HEAD,SIDES)
        for i in range(10):
            a=i*tau/10
            h=.466 if i==0 else .342 if i%2==0 else .231
            self.crystal(.283*sin(a),.267*cos(a),2.097,.097 if i%2==0 else .071,h,
                         .119*sin(a),HEAD)
        self.jewel(0,.35,2.154,.121,'247bf6',HEAD)
        for sign in (-1,1):
            self.pipe([(.243*sign,.211,1.792,.074),(.184*sign,.302,1.644,.087),
                       (.082*sign,.355,1.497,.092),(.043*sign,.42,1.312,.007)],self.hair,HEAD)
            self.pipe([(.009*sign,.309,1.797,.022),(.096*sign,.326,1.774,.053),
                       (.226*sign,.247,1.808,.019),(.273*sign,.233,1.867,.005)],'e7fcff',HEAD)
            if self.lod<2:
                for k in range(3):
                    self.pipe([(.241*sign,.071-k*.087,1.969,.052),(.281*sign,.007-k*.097,1.813,.049),
                               (.247*sign,-.108-k*.063,1.711,.023)],self.hair,HEAD,FINE)

    def hat_TUR(self):
        self.rings([(0,.007,2.018,.319,.307),(0,.006,2.096,.372,.344),
                    (0,-.028,2.242,.302,.277),(0,-.037,2.361,.252,.225),
                    (0,-.04,2.401,.144,.123)],self.sash,HEAD,(24,16,10))
        self.oval((0,-.039,2.388),(.223,.217,.079),self.trim,HEAD,SIDES,LEVELS)
        self.oval((0,-.038,2.457),(.118,.131,.086),self.coat,HEAD,SMALL,LEVELS)
        rows=self.tier((5,4,2))
        for k in range(rows):
            path=[]
            n=self.tier((19,15,11))
            for j in range(n+1):
                a=j*tau/n
                lift=(k/max(1,rows-1))*.129
                path.append((.324*sin(a),.289*cos(a),2.061+lift+.069*sin(a+k*.55),.052))
            self.pipe(path,IVORY if k!=rows-2 else self.trim,HEAD,(7,5,4))
        self.jewel(-.028,.344,2.163,.129,'0ccda1',HEAD)
        # Перо на брошці з піднятою борідкою і тонким стрижнем.
        self.patch([(-.086,2.192),(-.057,2.397),(-.137,2.535),(-.318,2.631),
                    (-.251,2.438),(-.18,2.291)],.298,.062,'09baa4',HEAD)
        self.pipe([(-.063,.357,2.19,.014),(-.104,.356,2.349,.018),(-.17,.348,2.492,.011),
                   (-.302,.337,2.615,.005)],GOLD,HEAD,SMALL)
        for sign in (-1,1):
            self.pipe([(.006*sign,.326,1.793,.027),(.084*sign,.344,1.748,.058),
                       (.192*sign,.302,1.748,.052),(.263*sign,.268,1.789,.028),
                       (.258*sign,.268,1.841,.018),(.219*sign,.277,1.819,.004)],self.hair,HEAD)
            self.oval((.272*sign,.083,1.748),(.033,.035,.071),self.trim,HEAD,SMALL,LEVELS)
        self.rings([(0,.347,1.46,.011,.018),(0,.284,1.579,.089,.092),
                    (0,.217,1.652,.163,.104),(0,.16,1.709,.167,.102)],self.hair,HEAD,(14,9,5),.72)

    def hat_DEU(self):
        # Клепаний купол із мідним гребенем і лінзою.
        self.rings([(0,0,2.012,.312,.29),(0,0,2.07,.323,.32),(0,0,2.19,.265,.268),
                    (0,0,2.27,.14,.146),(0,0,2.293,.081,.088)],self.coat,HEAD,(24,16,10))
        self.band((0,.008,2.041),(.335,.331,.033),self.trim,HEAD,SIDES)
        self.pipe([(0,-.26,2.053,.04),(0,-.195,2.231,.055),(0,0,2.29,.061),
                   (0,.186,2.215,.047),(0,.312,2.057,.032)],BRASS,HEAD)
        for i in range(-4,5):
            if self.lod<2:
                self.oval((sin(i*.33)*.321,cos(i*.33)*.32,2.054),(.02,.021,.022),SUN,HEAD,FINE,(4,3,0))
        for s in (-1,1):
            self.oval((s*.306,-.04,1.935),(.078,.106,.112),BRASS,HEAD,SMALL,LEVELS)
            self.oval((s*.349,-.04,1.935),(.058,.064,.071),self.coat,HEAD,SMALL,LEVELS)
        self.medallion(.117,.269,1.898,.123,INK,self.trim,HEAD)
        self.medallion(.117,.316,1.898,.087,'ff5614',BRASS,HEAD)
        self.bar((.117,.367,1.895),(.085,.012,.022),SUN,HEAD)

    def hat_FRA(self):
        self.band((0,0,2.089),(.309,.298,.095),IVORY,HEAD,SIDES)
        self.band((0,0,2.015),(.315,.303,.019),self.sash,HEAD,SIDES)
        self.oval((-.021,0,2.34),(.354,.315,.229),IVORY,HEAD,SIDES,(9,6,4))
        for i in range(self.tier((8,7,5))):
            a = tau*i/self.tier((8,7,5))
            self.oval((.236*cos(a)-.022,.214*sin(a),2.27+.047*cos(a)),
                      (.167,.152,.181),'fffbe9',HEAD,(12,8,6),(7,5,4),lean=-.032)
        if self.lod<2:
            for i in range(-3,4):
                self.bar((i*.065,.296-.013*i*i,2.08),(.011,.026,.086),'e4d8c0',HEAD)
        self.medallion(.182,.254,2.083,.062,'2761ae',self.sash,HEAD)

    def hat_ESP(self):
        self.oval((0,.253,1.765),(.217,.134,.141),'e69a72',HEAD,SIDES,(9,6,4))
        for s in (-1,1):
            self.oval((s*.085,.369,1.783),(.048,.019,.032),'642639',HEAD,SMALL,(5,4,3))
            self.pipe([(s*.254,0,1.988,.091),(s*.364,-.012,2.013,.105),
                       (s*.464,-.024,2.089,.066),(s*.506,.029,2.215,.009)],IVORY,HEAD,(13,9,6))
            self.band((s*.326,0,2.019),(.082,.109,.029),self.trim,HEAD,SMALL)
            self.oval((s*.191,-.012,2.138),(.144,.167,.11),self.hair,HEAD,SMALL,LEVELS)
        self.band((0,0,2.081),(.264,.259,.07),self.hair,HEAD,SIDES)
        self.band((0,0,2.023),(.277,.277,.017),GOLD,HEAD,SIDES)
        self.jewel(0,.281,2.07,.055,RED,HEAD)
        self.bar((0,.369,1.697),(.148,.027,.02),'63293b',HEAD)
        self.pipe([(-.055,.384,1.766,.015),(-.057,.405,1.702,.016),(0,.416,1.674,.017),
                   (.057,.405,1.702,.016),(.055,.384,1.766,.015)],SUN,HEAD,(7,5,0))

    def hat_PRT(self):
        self.band((0,-.01,2.071),(.352,.262,.064),INK,HEAD,SIDES)
        self.oval((0,-.033,2.193),(.346,.269,.163),self.coat,HEAD,SIDES,LEVELS)
        shape=[(-.429,2.23),(-.325,2.041),(-.13,2.003),(.145,2.005),(.336,2.057),
               (.424,2.241),(.23,2.202),(.075,2.321),(-.067,2.325),(-.244,2.201)]
        self.patch(shape,.196,.221,self.coat,HEAD)
        self.pipe([(x,.314,z,.019) for x,z in shape[5:]+shape[:1]],GOLD,HEAD,(8,6,4))
        self.pipe([(-.245,.164,2.045,.019),(-.134,.304,1.936,.018),(.015,.306,1.858,.014),
                   (.212,.206,1.774,.012)],INK,HEAD)
        self.oval((-.121,.291,1.902),(.103,.051,.093),SOLE,HEAD,(12,9,5),LEVELS)
        self.bar((0,.319,2.151),(.03,.037,.164),SUN,HEAD)
        self.bar((0,.319,2.183),(.121,.035,.024),SUN,HEAD)
        self.pipe([(-.098,.319,2.123,.012),(-.06,.319,2.081,.019),(0,.319,2.062,.019),
                   (.06,.319,2.081,.019),(.098,.319,2.123,.012)],SUN,HEAD)
        self.jewel(0,.333,2.227,.034,JADE,HEAD)
        self.pipe([(.234,.079,2.183,.023),(.317,.071,2.335,.062),(.407,.043,2.4,.039),
                   (.518,.046,2.412,.003)],'38dfcd',HEAD,(10,7,5))

    def hat_ITA(self):
        self.band((0,0,2.041),(.299,.276,.021),BRASS,HEAD,SIDES)
        for i in range(self.tier((12,10,6))):
            a=tau*i/self.tier((12,10,6))
            self.oval((.209*cos(a),.188*sin(a),2.097+.031*sin(3*a)),(.104,.094,.084),
                      self.hair,HEAD,SMALL,(5,4,3))
        # Лаврові гілки й окремі листки, розкриті навколо скронь.
        for s in (-1,1):
            self.pipe([(s*.026,.293,2.04,.018),(s*.193,.246,2.064,.027),
                       (s*.303,.071,2.115,.025),(s*.288,-.126,2.189,.012)],GOLD,HEAD)
            for i in range(self.tier((7,5,3))):
                t=i/self.tier((7,5,3))
                a=.198+1.85*t
                x=.325*sin(a)*s
                self.oval((x,.28*cos(a),2.087+.119*t),(.041,.045,.089),
                          GOLD if i%2 else SUN,HEAD,SMALL,(5,4,3),lean=-.046*s)
        self.jewel(0,.294,2.069,.048,RED,HEAD)

    def hat_SWE(self):
        self.oval((0,-.02,2.064),(.319,.308,.21),'365483',HEAD,SIDES,(8,6,4))
        self.band((0,0,2.046),(.341,.32,.045),'76acce',HEAD,SIDES)
        self.band((0,0,2.016),(.344,.328,.017),GOLD,HEAD,SIDES)
        for s in (-1,1):
            self.pipe([(s*.293,.006,2.067,.122),(s*.406,-.042,2.108,.116),
                       (s*.506,-.08,2.252,.082),(s*.494,-.057,2.394,.039),
                       (s*.414,.004,2.49,.005)],'fff1bf',HEAD,(12,9,5))
            self.oval((s*.303,-.01,2.068),(.109,.145,.145),BRASS,HEAD,SMALL,LEVELS)
            self.oval((s*.299,.103,2.054),(.067,.045,.068),GOLD,HEAD,SMALL,LEVELS)
        self.jewel(0,.327,2.086,.092,'39eff8',HEAD)
        self.bar((0,.279,1.992),(.054,.083,.177),'86afc7',HEAD)

    def hat_EGY(self):
        self.oval((0,-.012,2.046),(.348,.332,.223),self.sash,HEAD,SIDES,(8,6,4))
        self.band((0,0,2.045),(.356,.331,.048),GOLD,HEAD,SIDES)
        for s in (-1,1):
            self.patch([(s*x,z) for x,z in [(.205,2.128),(.391,2.151),(.474,1.998),
                       (.389,1.63),(.421,1.432),(.276,1.413),(.246,1.777)]],.039,.339,self.sash,HEAD)
            for i in range(self.tier((9,7,4))):
                t=i/self.tier((9,7,4))
                self.bar((s*(.334+.025*t),.214,1.46+.653*t),(.149+.054*t,.026,.036),
                         GOLD,HEAD,.02*s)
            self.bar((s*.318,.219,1.44),(.151,.04,.061),GOLD,HEAD)
            self.patch([(s*.022,1.886),(s*.184,1.862),(s*.255,1.907),(s*.191,1.826)],
                       .264,.029,self.hair,HEAD)
        self.pipe([(0,.322,2.048,.033),(0,.307,2.16,.045),(0,.253,2.231,.035),
                   (0,.259,2.271,.056),(0,.314,2.28,.032)],GOLD,HEAD)
        self.jewel(0,.332,2.067,.057,'15aede',HEAD)
        self.rings([(0,.349,1.39,.046,.039),(0,.33,1.5,.036,.03),
                    (0,.233,1.653,.062,.051)],self.sash,HEAD,SMALL)
        self.band((0,.35,1.413),(.053,.046,.021),GOLD,HEAD,SMALL)

    def hat_JPN(self):
        self.oval((0,-.069,2.032),(.316,.292,.169),self.hair,HEAD,SIDES,(7,6,4))
        self.rings([(0,-.204,2.075,.136,.078),(0,-.156,2.26,.084,.085),
                    (0,-.034,2.346,.115,.129),(0,.071,2.369,.18,.088)],self.hair,HEAD,SIDES,.81)
        self.band((0,-.132,2.266),(.12,.106,.036),RED,HEAD,SMALL)
        self.band((0,-.127,2.278),(.122,.108,.013),GOLD,HEAD,SMALL)
        for s in (-1,1):
            self.oval((s*.281,-.012,1.95),(.058,.136,.135),self.hair,HEAD,SMALL,LEVELS)
            for i in range(2):
                self.bar((s*(.193-.022*i),.256,1.831-.046*i),(.097,.024,.023),self.sash,HEAD,.021*s)
            for i in range(3):
                self.oval((s*(i+.54)*.054,.102,2.354),(.039,.08,.04),'38304b',
                          HEAD,FINE,(5,3,0))
        self.band((0,.002,2.018),(.316,.28,.036),IVORY,HEAD,SIDES)
        self.oval((0,.276,2.02),(.048,.02,.048),RED,HEAD,SMALL,LEVELS)

    def hat_CHN(self):
        self.oval((0,-.054,2.077),(.315,.302,.179),self.hair,HEAD,SIDES,LEVELS)
        self.band((0,-.009,2.046),(.316,.287,.041),GOLD,HEAD,SIDES)
        self.band((0,-.01,2.099),(.284,.251,.051),self.sash,HEAD,SIDES)
        self.band((0,0,2.188),(.231,.211,.085),INK,HEAD,SIDES)
        self.bar((0,0,2.272),(.79,.553,.063),self.trim,HEAD)
        self.bar((0,0,2.311),(.807,.568,.043),INK,HEAD)
        self.jewel(0,.312,2.073,.099,JADE,HEAD)
        # Ряди намистин закінчуються над очима, скроневі підвіски довші.
        for i in range(-4,5):
            if self.lod==2 and i%2:
                continue
            x=i*.088
            length=.089+.013*i*i
            self.bar((x,.284,2.278-length/2),(.013,.013,length),GOLD,HEAD)
            for k in range(self.tier((3,2,1))):
                self.oval((x,.288,2.261-length+.042*k),(.018,.019,.025),
                          JADE if k==0 else IVORY,HEAD,(7,5,4),(4,3,3))

    def mantle(self, color, lining, tilt):
        # Окремі складки, підкладка й підрубаний край. Зріз зліва
        # відкриває крок матадора, у капітана — дві поли з розрізом.
        n = self.tier((19,13,7))
        start = len(self.v)
        for inside in (False,True):
            for k,(h,w,d) in enumerate([(0,.56,-.581),(.044,.562,-.58),(.52,.466,-.486),
                                         (.86,.438,-.406),(1,.344,-.318)]):
                for i in range(n):
                    t = 2*i/(n-1)-1
                    fold = cos(t*4*pi)
                    split = .36*max(0,1-abs(t)*3.1) if self.id=='PRT' else 0
                    base = (.47+.32*tilt*t+split) if self.id!='CHN' else .325
                    x = t*w + (1-h)*tilt*.19
                    y = d+.159*t*t-.018*fold+(.029 if inside else 0)
                    z = base + (1.589-base)*h + (.012*fold+.041*t*t)*(1-h)
                    swatch = self.trim if i in (0,n-1) or k==0 else lining if inside else color
                    self.vertex((x,y,z),swatch,T,(.83+.14*fold) * (.62 if inside else 1))
        stride = 5*n
        for offset in (0,stride):
            for k in range(4):
                for i in range(n-1):
                    q=start+offset+k*n+i
                    self.f.append((q,q+1,q+1+n,q+n))
        for i in (0,n-1):
            for k in range(4):
                q=start+i+k*n
                self.f.append((q,q+n,q+n+stride,q+stride))
        for k in (0,4):
            for i in range(n-1):
                q=start+k*n+i
                self.f.append((q,q+1,q+1+stride,q+stride))

    def clothing(self):
        id = self.id
        c,b,d,y = self.chest,self.waist,self.depth,self.front
        a = min(.345,d)
        self.rings([(0,0,.756,.297,.199),(0,0,.824,.364,.26),(0,0,1.063,.341,.226)],self.pants,T,SIDES,.78)
        self.rings([(0,.019,.841,b-.018,d*.84),(0,.031,.929,b,d*.95),
                    (0,.04,1.068,b,d),(0,.04,1.174,(b+c)*.5,d),(0,.048,1.333,c,a),
                    (0,.018,1.483,c,.304),(0,0,1.59,c-.039,.258),(0,0,1.657,.23,.166)],
                   self.coat,T,(24,16,10),.85,(range(8),[0,1,2,3,5,7],[0,2,3,5,7]))
        self.band((0,.028,.935),(b+.027,d*1.03,.068),self.sash,T,SIDES)
        self.band((0,.028,.88),(b+.032,d*1.043,.017),self.trim,T,SIDES)
        self.bar((0,d+.062,.951),(.196,.066,.132),self.trim)
        self.bar((0,d+.098,.953),(.15,.024,.091),INK)
        self.jewel(0,d+.125,.953,.064,JADE if id in ('SWE','PRT','CHN') else RED,T)
        self.band((0,0,1.594),(.302,.281,.066),self.sash,T,SIDES)
        if id in ('ESP','PRT','ITA','SWE','CHN','POL','TUR'):
            self.mantle(self.sash if id!='ESP' else self.coat,INK,{'ESP':1,'ITA':-.36}.get(id,0))
        if id=='POL':
            count=self.tier((17,12,6))
            for i in range(count):
                a=i*tau/count
                self.oval((.407*sin(a),.267*cos(a),1.564-.05*cos(a)),
                          (.129,.135,.108),IVORY if i%2 else 'b2dbff',T,SMALL,LEVELS)
            for s in (-1,1):
                for i in range(3):
                    self.crystal(s*(.408+i*.062),-.118+.084*i,1.53,.083,.392-.063*i,.147*s,T)
                self.pipe([(0,.380,1.279,.024),(.173*s,.363,1.349,.031),(.313*s,.262,1.491,.025)],
                          self.trim,T,SMALL)
                self.pipe([(.117*s,.38,1.088,.014),(.159*s,.35,1.201,.025),(.353*s,.233,1.347,.022)],
                          IVORY,T,FINE)
            self.jewel(0,.413,1.216,.121,'0fcbff',T)
            for i in range(6):
                a=i*tau/6
                self.pipe([(0,.395,1.216,.014),(.189*sin(a),.373,1.216+.189*cos(a),.014)],'a6faff',T,SMALL)
        if id=='TUR':
            self.rings([(0,.017,.881,b+.012,d),(0,.041,.938,b+.035,d+.011),
                        (0,.036,1.014,b+.019,d)],self.sash,T,SIDES)
            self.medallion(0,d+.071,.966,.113,JADE)
            for s in (-1,1):
                self.pipe([(.356*s,-.22,.677,.092),(.384*s,.009,1.131,.083),
                           (.297*s,.279,1.438,.083),(.222*s,.218,1.593,.064)],self.sash,T)
                self.pipe([(.293*s,.188,1.611,.018),(.304*s,.314,1.48,.022),
                           (.208*s,.384,1.334,.018),(.106*s,.405,1.047,.015)],self.trim,T)
                if self.lod<2:
                    for k in range(4):
                        self.bar((.112*s,.427-.012*k,1.092+.082*k),(.178,.033,.024),self.trim,T,.134*s)
                        self.oval((.183*s,.427-.012*k,1.109+.082*k),(.031,.028,.029),JADE,T,FINE,LEVELS)
            self.medallion(0,.373,1.492,.09,'c82548')
        if id == 'DEU':
            # Циферблат, парні гофровані труби й заклепки на литих пластинах.
            self.medallion(0,.387,1.324,.192,INK,self.trim)
            self.medallion(0,.43,1.324,.127,'ff5818',BRASS)
            self.medallion(0,.477,1.324,.071,IVORY,GOLD)
            for s in (-1,1):
                self.band((s*.314,-.319,1.283),(.102,.102,.382),self.sash,T,SMALL)
                self.band((s*.321,-.321,1.665),(.116,.118,.043),BRASS,T,SMALL)
                self.pipe([(s*.341,-.308,1.641,.057),(s*.258,-.22,1.759,.054),
                           (s*.276,.148,1.633,.046),(s*.111,.337,1.443,.041)],self.trim,T)
                for k in range(self.tier((6,4,0))):
                    z=1.061+.071*k
                    self.oval((s*.241,y-.042,z),(.031,.029,.031),self.trim,T,FINE,(5,3,0))
            for k in range(3):
                self.bar((0,y-.016,1.024+.044*k),(.462-.066*k,.084,.026),self.sash)
        if id == 'FRA':
            for s in (-1,1):
                for k in range(4):
                    self.oval((s*.121,[y,y-.008,y-.042,y-.084][k],1.087+.103*k),
                              (.034,.031,.034),INK,T,SMALL,(5,4,3))
                self.pipe([(s*.294,.06,1.59,.094),(s*.189,.277,1.543,.087),
                           (0,.374,1.471,.067)],self.sash,T)
            self.oval((0,.374,1.471),(.081,.082,.078),RED,T,SMALL,LEVELS)
            self.patch([(-.028,1.478),(.071,1.389),(.224,1.401),(.146,1.455),(.046,1.508)],
                       .404,.035,RED)
            # Хліб у полотняній торбі на спині.
            self.band((-.033,-.397,1.109),(.355,.151,.239),'985336',T,SIDES)
            self.band((-.033,-.409,1.317),(.374,.162,.043),'efbf6d',T,SIDES)
            for s in (-1,1):
                self.oval((s*.218,-.393,1.591),(.113,.113,.511 if s==1 else .432),
                          'e28932',T,(15,9,6),(10,7,5),lean=s*.177)
                for k in range(3):
                    self.bar((s*(.171+.033*k),-.5,1.489+.106*k),(.141,.026,.037),'ffd479',T,.024*s)
        if id in ('ESP','PRT'):
            self.rings([(0,d,.915,.137,.049),(0,y,1.097,.162,.057),(0,a+.041,1.327,.17,.041),
                        (0,.263,1.532,.194,.071)],IVORY if id=='ESP' else INK,T,SMALL,.7)
            for s in (-1,1):
                self.pipe([(s*.131,d+.016,.938,.023),(s*.155,y+.022,1.14,.026),
                           (s*.19,a+.048,1.311,.038),(s*.278,.209,1.562,.071)],self.trim,T)
                for i in range(4):
                    self.oval((s*(.212+i*.016),[d-.012,d-.026,a-.032,.256][i],1.039+i*.117),
                              (.03,.03,.031),SUN,T,SMALL,(5,4,3))
                if id=='ESP':
                    self.patch([(s*.099,1.397),(0,1.461),(s*.155,1.526),(s*.173,1.409)],
                               .342,.057,INK)
            if id=='PRT':
                for i in range(5):
                    self.bar((0,y+.045-i*.013,1.06+i*.072),(.263,.028,.027),IVORY,T)
                self.pipe([(-.33,.163,1.565,.067),(-.21,.347,1.391,.065),
                           (0,y+.081,1.226,.06),(.26,y-.026,1.044,.056)],'af502b',T)
                self.medallion(0,y+.126,1.24,.088,JADE,self.trim)
        if id in ('ITA','EGY','CHN'):
            for i in range(self.tier((10,8,6))):
                ang = tau*i/self.tier((10,8,6))
                x = .362*sin(ang)
                yf = .273*cos(ang)
                self.rings([(x*1.164,.018+yf*1.359,.653,.103,.08),
                            (x*1.149,.019+yf*1.341,.723,.112,.091),
                            (x,.018+yf,.939,.121,.092)],
                           self.sash if i%2 else self.coat,T,(8,6,4),.67)
                self.oval((x*1.218,.023+yf*1.538,.721),(.025,.034,.027),GOLD,T,FINE,(5,3,0))
        if id == 'ITA':
            # Парний рельєф лаврових гілок на кірасі.
            for s in (-1,1):
                for i in range(self.tier((5,4,2))):
                    self.oval((s*(.056+i*.061),.364-.007*i*i,1.297+.053*i),
                              (.071,.034,.039),GOLD,T,SMALL,(5,4,3),lean=s*.028)
                for i in range(3):
                    self.bar((s*.136,.338,1.062+i*.076),(.216,.048,.036),BRASS,T,.023*s)
                self.pipe([(s*.308,.104,1.584,.091),(s*.202,.273,1.551,.063),
                           (s*.076,.331,1.449,.044)],self.sash,T)
            self.medallion(0,.36,1.402,.111,RED)
        if id == 'SWE':
            for i in range(self.tier((18,12,8))):
                a=tau*i/self.tier((18,12,8))
                self.oval((.415*cos(a),.288*sin(a),1.568+.044*sin(a*3)),
                          (.117,.126,.138),('e8d6c6','bda6ae','feefe4')[i%3],
                          T,SMALL,LEVELS,lean=.056*cos(a))
            self.pipe([(-.346,.199,1.526,.054),(-.209,.361,1.341,.063),
                       (.06,.369,1.163,.057),(.29,.277,.994,.068)],'733e31',T)
            self.medallion(0,.389,1.198,.099,JADE,self.trim)
        if id == 'EGY':
            for i in range(4):
                self.band((0,.04,1.053+i*.06),(.348+i*.018,.263+i*.007,.017),'d2a664',T,SIDES)
            for i in range(4):
                self.band((0,.021,1.329+i*.071),(.432-i*.019,.347-i*.017,.042),
                          [GOLD,self.sash,'14aba6',GOLD][i],T,(24,16,9))
            self.medallion(0,.386,1.315,.096,'09b3c9')
            self.patch([(-.118,.951),(.118,.951),(.153,.559),(0,.511),(-.153,.559)],.479,.049,GOLD)
            self.jewel(0,.512,.733,.119,self.sash,T)
        if id=='JPN':
            for s in (-1,1):
                self.pipe([(s*.301,.022,1.572,.105),(s*.221,.295,1.481,.091),
                           (0,.468+.048*s,1.315,.077),(-s*.211,.471,1.197,.059)],
                          self.sash if s<0 else IVORY,T)
            self.band((0,.041,1.028),(.531,.496 if self.lod==2 else .476,.066),'fce1a1',T,(24,16,12))
            for i in range(self.tier((30,18,0))):
                a=tau*i/self.tier((30,18,0))
                self.oval((.526*cos(a),.041+.462*sin(a),1.026),(.046,.051,.07),
                          'ffe8b7',T,(7,5,0),(4,3,0),lean=.031)
            self.patch([(-.261,1.041),(.261,1.041),(.241,.582),(0,.493),(-.241,.582)],.446,.062,self.sash)
            self.medallion(0,.492,.781,.163,GOLD,IVORY)
            for i in (-1,1):
                self.bar((.257*i,.443,.741),(.023,.055,.366),GOLD,T)
        if id=='CHN':
            for i in range(3):
                self.band((0,.034,1.091+i*.117),(.408+i*.025,d+.032,.029),INK,T,SIDES)
                for s in (-1,1):
                    for j in range(1,4 if self.lod<2 else 3):
                        self.bar((.105*j*s,d+.061-j*j*.012,1.081+i*.117),(.091,.059,.074),
                                 ['39af87','299777','267a68'][i],T,.008*s)
            self.medallion(0,.411,1.227,.137,JADE,GOLD)
            for s in (-1,1):
                self.pipe([(s*.36,.112,1.526,.036),(s*.24,.338,1.429,.032),
                           (0,.388,1.341,.026)],GOLD,T)

    def arm(self, side, sign):
        x = sign*.497
        id = self.id
        arm, elbow = 'arm'+side, 'elbow'+side
        sleeve = self.coat if id not in ('EGY','ITA','JPN') else self.skin
        glove = '37435f' if id=='DEU' else self.skin
        self.rings([(x,0,.968,.122,.128),(x,0,1.077,.142,.144),
                    (x,0,1.169,.138,.141),(x,0,1.22,.127,.134),
                    (x,0,1.271,.135,.141),(x,0,1.42,.155,.156),
                    (x*.953,0,1.545,.151,.156)],
                   sleeve,(arm,elbow,1.22,.216),(14,10,5),.9,(range(7),[0,1,3,4,6],[0,2,3,5,6]))
        self.rings([(x,0,1.344,.159,.165),(x,0,1.455,.171,.172),
                    (x*.942,0,1.581,.159,.162),(x*.813,0,1.645,.133,.137)],
                   self.coat,arm,(14,10,5),.88)
        self.band((x,0,1.369),(.17,.18,.029),self.sash,arm,(14,10,5))
        self.band((x,0,1.041),(.163,.168,.073),self.sash,elbow,(14,10,5))
        self.band((x,0,1.091),(.168,.17,.018),self.trim,elbow,(12,9,5))
        self.band((x,0,.979),(.166,.169,.018),self.trim,elbow,(12,9,5))
        if id in ('DEU','SWE','CHN','EGY','ITA'):
            self.jewel(x,.171,1.036,.051,JADE if id!='DEU' else 'ff6217',elbow)
        self.oval((x,0,.898),(.151,.151,.148),glove,elbow,(12,9,5),(8,5,4))
        self.oval((x-.118*sign,.081,.922),(.076,.073,.109),glove,elbow,SMALL,LEVELS,lean=.032*sign)
        if self.lod<2:
            for i in range(4):
                self.oval((x+.036*sign,.097-i*.064,.803+.016*abs(i-1)),
                          (.099,.044,.069),glove,elbow,FINE,LEVELS,lean=.018*sign)
        if id in ('DEU','ESP','PRT','ITA','CHN'):
            self.rings([(x*.961,0,1.45,.181,.196),(x*.961,0,1.52,.217,.227),
                        (x*.961,0,1.615,.189,.206),(x*.941,0,1.673,.112,.129)],
                       self.coat if id=='DEU' else self.sash,T,(14,10,5),.73)
            self.band((x*.961,0,1.519),(.236 if id in ('PRT','ESP') and self.lod==2 else .218,.23,.024),self.trim,T,(14,10,8 if id in ('PRT','ESP') else 6),.76)
            self.medallion(x*.96,.222,1.583,.069,JADE if id=='CHN' else RED,self.trim)
            if id in ('ESP','PRT'):
                for i in range(self.tier((9,6,0))):
                    a=i*pi/self.tier((9,6,0))
                    self.band((x*.965+sign*.214*sin(a),.218*cos(a),1.457),(.025,.025,.063),GOLD,T,(7,5,0))
            if id=='DEU':
                for i in range(3):
                    self.band((x*.965,0,1.511+i*.046),(.216-i*.009,.222-i*.01,.011),
                              self.trim if i==0 else '7883a2',T,(15,9,0))
        elif id in ('EGY','JPN'):
            for i in range(3):
                self.band((x,0,1.113+i*.058),(.147,.154,.023),IVORY,elbow if i<2 else arm,SMALL)

    def leg(self, side, sign):
        x = .199*sign
        leg,knee,foot = 'leg'+side,'knee'+side,'foot'+side
        warm = self.id in ('JPN','EGY','ITA')
        boot = {'FRA':'3c355b','DEU':'293353','SWE':'67404a','CHN':'402438','POL':'3165ad','TUR':'7e2a35'}.get(self.id,'47233b')
        self.rings([(x,0,.144,.123,.123),(x,-.014,.262,.137,.151),(x,-.012,.389,.136,.145),
                    (x,0,.454,.128,.139),(x,.011,.53,.136,.153),(x,.005,.626,.148,.154),
                    (x,0,.783,.171,.194),(x-.01*sign,0,.947,.184,.198)],
                   self.skin if warm else self.pants,(leg,knee,.53,.22),(14,10,5),.9,
                   (range(8),[0,2,3,4,5,7],[0,2,4,6,7]))
        self.band((x,0,.338),(.161,.177,.118),IVORY if warm else boot,knee,(12,9,5))
        self.band((x,0,.445),(.168,.181,.029),self.trim,knee,(12,9,5))
        if warm:
            for i in range(2):
                self.bar((x,.169,.329),(.206,.034,.031),self.sash,knee,.069*(-1)**i)
        if self.id in ('CHN','SWE','DEU','POL','TUR'):
            self.jewel(x,.182,.378,.068,JADE if self.id!='DEU' else RED,knee)
        if self.id=='FRA':
            for k in (-1,0,1):
                self.bar((x+k*.073,.164-.012*abs(k),.721),(.033,.029,.227),'7face7',leg)
        self.rings([(x,.061,0,.154,.218),(x,.061,.03,.163,.239),
                    (x,.061,.067,.166,.232)],SOLE,foot,(16,10,8),.64)
        self.rings([(x,.06,.062,.157,.234),(x,.06,.137,.162,.236),
                    (x,.046,.179,.147,.207),(x,.003,.218,.14,.167),(x,0,.277,.131,.132)],
                   boot,foot,(16,10,8),.72,(range(5),[0,1,2,4],[0,2,4]))
        self.band((x,.062,.061),(.166,.239,.018),self.trim,foot,(16,10,8),.64)
        self.oval((x,.221,.116),(.146,.09,.062),boot,foot,(12,8,6),(5,4,3))
        if self.lod<2:
            self.bar((x,.172,.204),(.145,.044,.038),self.trim,foot)


def export(country, *, name=None, sculpt=Guardian, joints=None):
    name = name or CHARACTERS[country][0]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    actor = bpy.data.objects.new(name, bpy.data.armatures.new(name+'Rig'))
    bpy.context.scene.collection.objects.link(actor)
    bpy.context.view_layer.objects.active = actor
    actor.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(parent,location) in (joints or cast['pivots'](False,True)).items():
        bone = actor.data.edit_bones.new(key)
        bone.head = location
        bone.tail = Vector(location)+Vector((0,0,.13))
        if parent:
            bone.parent = actor.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    paint = bpy.data.materials.new(name+'Paint')
    if not paint.node_tree:
        paint.use_nodes = True
    nodes = paint.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .64
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Paint'
    paint.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    for lod in range(3):
        model = sculpt(country,lod).finish(actor,paint)
        bpy.ops.object.select_all(action='DESELECT')
        actor.select_set(True)
        model.select_set(True)
        path = OUT / f'{name}-{lod}.glb'
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
            export_animations=False, export_texcoords=False, export_vertex_color='ACTIVE',
            export_all_vertex_colors=False, export_yup=True, export_skins=True)
        model.hide_render = lod>0
        model.hide_set(lod>0)
        print(f'{country} {name} LOD{lod}: {len(model.data.polygons)} triangles, {len(model.data.vertices)} vertices, {path.stat().st_size} bytes')
    bpy.ops.object.select_all(action='DESELECT')
    actor.select_set(True)
    bpy.context.view_layer.objects.active = actor
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID'
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_distance = 4.65
            space.region_3d.view_location = (0,0,1.245)
            space.region_3d.view_rotation = Vector((1.2,-4,-.54)).to_track_quat('-Z','Y')
            space.region_3d.view_perspective='PERSP'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(LAB / f'{name}.blend'),compress=True)


if __name__ == '__main__':
    selected = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else CHARACTERS
    for code in selected:
        export(code)
