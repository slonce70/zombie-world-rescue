"""Місцеві персонажі. blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/character-lab/build_regional.py
За потреби після -- передайте трилітерні коди країн.
"""
from pathlib import Path
from math import sin, cos, tau, pi
import runpy
import sys

kit = runpy.run_path(str(Path(__file__).with_name('build_world_cast.py')))
Sculpt = kit['cast']['Sculpt']
H, T, B = 'head', 'torso', 'body'
INK, GOLD, WHITE, SUN = '16233b', 'ffb737', 'fff3d4', 'ffe394'
BRONZE, RED, SLATE, SEA = '974025', 'dc2241', '596986', '19c9b0'
FINE, LINES = (7, 5, 0), (6, 4, 0)
# Ім'я ресурсу, обличчя, тінь, костюм, кант, орнамент, очі, ширина.
MODELS = {
    'POL': ('conductor','effaff','8fc9f9','243361','c12f39',GOLD,'88ceff',.31),
    'SWE': ('flurry','d9faff','8ad6ec','2065aa','ffbe35','f7ede7','70e5fc',.31),
    'DEU': ('clockwork','98c576','307a68','364659','f88e24','b0d7df','ffbd21',.304),
    'FRA': ('souffle','a6df71','468356','503479','ff5e83','fff6d4','dbff4e',.212),
    'ESP': ('bravo','984531','502236','b5183b','ffac2d',WHITE,'ff7831',.346),
    'PRT': ('surf','268c99','183f66','174973','30d7c7','ffe486','ffc84a',.346),
    'ITA': ('laurel','99cd66','388061','99383b','ffc033','ffdf92','ff903a',.322),
    'TUR': ('vendor','80ba69','337567','056a76','e83637',GOLD,'ffd63c',.241),
    'EGY': ('linen','dcd1b3','997453','ebd7af','17668a','efb731','41fff2',.228),
    'JPN': ('kabuto','6caf9e','1e5255','272749','b6203d','ffdb86','ff7936',.256),
    'CHN': ('kiln','bf7450','793c33','984b37','d68949','6ac7a0','ffc46b',.268),
}

def joints(country):
    data = kit['cast']['pivots'](False, False)
    radius = MODELS[country][-1]
    snow = country in ('POL', 'SWE')
    if snow:
        data[H] = (B,(0,0,1.539))
    for sign, side in [(-1,'L'), (1,'R')]:
        x = sign*(radius+.073)
        h = 1.095 if snow else 1.52
        arm = 'arm'+side
        data[arm] = (B,(x,0,h))
        data['elbow'+side] = (arm,(x,0,h-.3))
        for bone in ('leg','knee','foot'):
            name = bone+side
            parent, (_,y,z) = data[name]
            data[name] = (parent,(sign*(.155 if radius>.291 else .136),y,z))
    return data


class Villain(Sculpt):
    pipe = kit['Guardian'].pipe
    medallion = kit['Guardian'].medallion

    def __init__(self,country,lod):
        super().__init__(False,lod)
        self.id = country
        (_,self.skin,self.shade,self.coat,self.trim,self.orn,self.eye,self.r) = MODELS[country]
        self.snow = country in ('POL','SWE')
        self.bull = country in ('ESP','PRT')
        self.armor = country in ('CHN','ITA','JPN','DEU')
        self.linen = country == 'EGY'
        self.pts = joints(country)

    def spot(self,x,y,z,r,color,bone=H):
        self.oval((x,y,z),(r,.57*r,r),color,bone,(8,6,0),(5,4,0))

    def face(self):
        if self.snow:
            self.oval((0,.027,1.556),(.308,.305,.301),self.skin,H,(18,13,9),(10,7,5))
            for s in (-1,1):
                self.oval((s*.106,.307,1.583),(.041,.032,.048),INK)
                self.spot(s*.112,.33,1.6,.01,WHITE)
                self.oval((s*.176,.263,1.489),(.071,.032,.039),'ff9190',H,(9,6,0))
            self.pipe([(0,.275,1.527,.066),(-.012,.463,1.51,.045),(-.029,.627,1.535,.003)],'ff8423',H)
            for i in range(-2,3):
                self.oval((.055*i,.285-.007*i*i,1.407+.012*i*i),(.017,.022,.018),INK,H,(7,5,4),4)
            return
        r = .315 if self.bull else .247
        self.rings([(0,.088,1.623,r*.45,.129),(0,.084,1.658,r*.779,.172),
            (0,.055,1.77,r*.945,.215),(0,.029,1.913,r,.221),
            (0,.004,2.025,r*.864,.196),(0,0,2.081,r*.462,.108)],self.skin,H,(16,12,8),.812)
        for k in (-1,1):
            x=k*r*.396
            self.oval((k*r,.012,1.817),(.071,.064,.089),self.shade,H,(9,6,0))
            if self.linen or self.id=='JPN':
                self.oval((x,.249,1.876),(.122,.061,.084),INK)
            else:
                self.oval((x,.25,1.861),(.094,.06,.101 if k==1 else .088),WHITE)
            self.oval((x,.299,1.867),(.057,.035,.065),self.eye)
            self.oval((x,.326,1.867),(.027,.016,.045),INK,H,(9,6,0))
            self.spot(x-.017,.339,1.888,.013,WHITE)
            self.bar((x,.291,1.942),(.181,.059,.046),self.shade if self.linen else INK,H,k*.033)
        if self.bull:
            self.oval((0,.289,1.718),(.242,.159,.119),self.shade,H,(16,11,8))
            for s in (-1,1):
                self.oval((s*.085,.428,1.755),(.046,.032,.035),INK)
                self.oval((.329*s,.014,1.877),(.12,.063,.078),self.skin,H,lean=.049*s)
                self.pipe([(.21*s,0,1.961,.103),(.394*s,0,2.029,.088),
                    (.468*s,.021,2.132,.063),(.486*s,.081,2.284,.006)],WHITE,H,(10,7,5))
            self.pipe([(.073*cos(i*pi/6),.452,1.655+.073*sin(i*pi/6),.018) for i in range(13)],GOLD,H,LINES)
            return
        if self.linen:
            for i in range(3):
                self.band((0,.033,1.984+i*.045),(.26-.014*i,.236-.012*i,.022),[WHITE,'c5ac86',self.skin][i],H)
                self.bar((0,.272,1.638+i*.048),(.349,.081,.039),[self.skin,'fff0bf','d5b98f'][i],H,(-1)**i*.032)
            self.bar((-.153,.273,1.876),(.073,.064,.44),self.skin,H,.018)
        elif self.id=='JPN':
            self.oval((0,.237,1.712),(.191,.096,.105),self.trim)
            for k in (-1,1):
                self.pipe([(.053*k,.308,1.711,.036),(.107*k,.334,1.702,.025),(.147*k,.345,1.75,.004)],WHITE,H)
            for i in range(-1,2): self.bar((i*.032,.338,1.688),(.012,.008,.031),INK,H)
        elif self.id=='FRA':
            self.oval((0,.23,1.705),(.145,.139,.133),'73bb32')
            self.oval((0,.331,1.733),(.102,.063,.095),'a4fb35')
            self.oval((0,.377,1.733),(.071,.025,.059),'365528')
            for i in range(3):
                self.spot(-.055+i*.051,.378,1.668-i*.029,.024,'b4f836')
        else:
            self.oval((0,.26,1.728),(.132,.043,.059),INK)
            self.oval((0,.271,1.794),(.052,.042,.044),self.shade,H,FINE)
            for i in [-2,-1,1]:
                self.bar((i*.036,.305,1.754),(.029,.031,.044),WHITE,H,.004*i)
            if self.id in ('CHN','TUR'):
                for k in (-1,1):
                    self.pipe([(0,.307,1.772,.016),(.064*k,.318,1.768,.031),
                        (.145*k,.294,1.748,.017),(.182*k,.285,1.779,.003)],INK,H)

    def hair_and_hat(self):
        cid=self.id
        if cid=='POL':
            self.rings([(0,0,1.725,.324,.305),(0,-.045,1.865,.337,.343),
                        (0,-.045,1.937,.242,.261)],self.coat,H,(20,12,8))
            self.band((0,0,1.755),(.328,.316,.025),RED,H)
            self.oval((0,.235,1.714),(.309,.204,.031),INK)
            self.medallion(0,.307,1.815,.068,GOLD,BRONZE,H)
            for k in (-1,1):
                for i in range(2):self.bar((k*.105,.299,1.84-.032*i),(.119,.031,.018),GOLD,H,.012*k)
        elif cid=='SWE':
            self.rings([(0,0,1.685,.303,.321),(0,0,1.797,.302,.317),
                (.056,0,1.936,.174,.198),(.112,0,2.022,.052,.082)],self.coat,H)
            self.band((0,0,1.714),(.333,.344,.053),self.trim,H)
            self.oval((.112,.009,2.063),(.106,.098,.091),WHITE)
            if self.lod<2:
                for i in range(-4,5):
                    a=i*.29
                    self.spot(.306*sin(a),.324*cos(a),1.804,.019,WHITE)
        elif self.bull:
            for i in range(-1,2):
                self.oval((.079*i,.132,2.03),(.106,.091,.092),self.shade,lean=.03*i)
            if cid=='PRT':self.band((0,.017,2.04),(.289,.244,.041),SEA,H)
            else:self.medallion(0,.231,2.034,.074,RED,GOLD,H)
        elif cid=='DEU':
            self.oval((0,.001,2.035),(.284,.259,.181),SLATE)
            self.band((0,0,2.015),(.31,.294,.033),self.coat,H)
            for k in (-1,1):
                self.oval((k*.127,.256,2.069),(.113,.061,.094),self.trim)
                self.oval((k*.127,.31,2.069),(.078,.031,.063),'85edff')
                self.spot(k*.113,.342,2.088,.022,WHITE)
        elif cid=='FRA':
            self.oval((-.042,-.031,2.092),(.304,.268,.127),self.coat,H,(14,9,7),lean=-.069)
            self.band((0,0,2.005),(.254,.262,.031),self.trim,H)
            self.oval((-.1,.002,2.218),(.036,.04,.055),self.trim)
            for k in (-1,1):
                for j in range(3):self.oval((k*.225,.015-j*.112,1.938-j*.047),(.082,.097,.097),'d7933b')
        elif cid=='TUR':
            self.rings([(0,0,1.995,.262,.247),(0,0,2.196,.195,.196)],RED,H)
            self.band((0,0,2.011),(.267,.255,.029),GOLD,H)
            self.pipe([(0,0,2.224,.022),(.223,0,2.205,.019),(.276,0,1.965,.038)],INK,H)
        elif cid=='ITA':
            self.oval((0,-.018,2.018),(.273,.267,.19),GOLD,H,(16,10,7))
            self.band((0,0,1.998),(.292,.268,.038),BRONZE,H)
            for i in range(-4,5):
                a=.266*i
                self.pipe([(0,-.072+.211*sin(a),2.007+.18*cos(a),.043),
                   (0,-.068+.372*sin(a),2.043+.378*cos(a),.061)],RED if i%2 else 'b62239',H)
            for k in (-1,1):
                self.patch([(k*.224,1.966),(k*.286,1.889),(k*.181,1.677),(k*.159,1.803)],.16,.116,GOLD,H)
        elif cid=='EGY':
            self.band((0,.031,2.069),(.224,.211,.024),GOLD,H)
            self.medallion(0,.259,2.051,.059,SEA,GOLD,H)
            self.pipe([(-.145,-.169,1.99,.045),(-.343,-.22,1.897,.032),(-.418,-.29,1.694,.025)],WHITE,H)
        elif cid=='JPN':
            self.rings([(0,0,1.976,.315,.321),(0,0,2.049,.276,.281),(0,0,2.192,.085,.081)],INK,H)
            for k in (-1,1):
                self.patch([(0,1.972),(.143*k,2.019),(.259*k,2.267),(.114*k,2.126)],.274,.068,GOLD,H)
                for i in range(3):
                    self.band((k*(.242+i*.016),-.016,1.944-.089*i),(.068,.218,.048),RED if i%2 else INK,H,(8,6,4))
            self.medallion(0,.316,2.03,.065,RED,GOLD,H)
        elif cid=='CHN':
            self.oval((0,0,2.017),(.26,.256,.124),self.shade)
            self.band((0,0,2.018),(.268,.262,.027),self.trim,H)
            self.oval((0,-.067,2.176),(.125,.122,.102),self.coat)
            self.band((0,-.046,2.137),(.121,.122,.025),self.orn,H)
            for s in (-1,1):
                self.pipe([(.211*s,.041,1.989,.043),(.268*s,.071,1.791,.031),(.179*s,.106,1.693,.024)],self.shade,H)

    def clothing(self):
        r=self.r
        if self.snow:
            self.oval((0,0,.444),(.468,.444,.466),self.skin,B,(19,13,9),(12,7,5))
            self.oval((0,0,1.036),(.38,.367,.391),self.skin,T,(17,11,8),(10,6,5))
            self.band((0,0,1.323),(.352,.369,.064),self.trim,T)
            self.band((0,0,1.284),(.356,.377,.018),self.coat,T)
            self.patch([(-.247,1.333),(-.092,1.288),(-.162,.829),(-.299,.854)],.349,.063,self.trim)
            for i in range(3):self.bar((-.221,.39,.893+.029*i),(.127,.017,.014),self.orn,T,.012)
            for i in range(3):
                self.oval((.018,.344-.01*i,1.189-.146*i),(.048,.046,.048),INK,T)
            return
        d=r*.864
        self.rings([(0,0,.894,r*.85,d*.804),(0,0,.966,r,d),
            (0,.021,1.138,r*1.04,d),(0,.014,1.417,r,d*.981),
            (0,0,1.54,r*.939,d*.908),(0,0,1.622,r*.612,d*.61)],self.coat,T,(16,10,7),.794)
        self.band((0,0,1.623),(.142,.147,.079),self.skin,T)
        self.band((0,0,1.013),(r*1.046,d*1.082,.061),self.trim)
        self.band((0,0,1.6),(r*.849,d*.871,.041),self.trim)
        self.bar((0,d*1.082,1.008),(.135,.047,.107),GOLD)
        self.bar((0,d*1.082+.034,1.008),(.071,.037,.057),self.coat)
        if self.armor:
            for j in range(3):
                self.band((0,.012,1.148+.144*j),(r*1.049,d*1.062,.056),
                          self.trim if j==2 else self.shade if self.id=='CHN' else INK,T)
                if self.lod<2:
                    for i in range(-2,3):
                        self.bar((i*r*.326,d*(1.089-.054*i*i)+.023,1.148+.144*j),
                            (r*.277,.042,.093),self.orn if j==2 else self.coat)
            self.medallion(0,d+.071,1.381,.099,self.trim,self.orn)
            for k in (-1,1):
                self.bar((k*r*.65,d*.844,1.422),(.062,.072,.326),self.orn,T,-.021*k)
                self.bar((k*r*.654,d*.796,.909),(.118,.05,.22),self.coat,T,.029*k)
        elif self.linen:
            for i in range(5):
                self.band((0,.014,1.128+i*.094),(r*(1.073-.012*i),d*(1.038-.018*i),.044),
                          WHITE if i%2 else 'bfa17e')
            for k in (-1,1):
                self.bar((k*.027,.226,1.358),(.416,.064,.073),self.skin,T,.161*k)
            self.medallion(0,.27,1.414,.081,self.trim,GOLD)
            for i in range(3):
                self.band((0,.003,1.502+i*.043),(.251-i*.011,.209-i*.011,.021),self.trim if i==1 else GOLD)
        elif self.bull:
            self.oval((0,-.116,1.476),(.389,.312,.264),self.shade,T)
            self.patch([(-.239,1.596),(.247,1.596),(.084,1.211),(-.047,1.25)],.264,.081,self.trim)
            self.medallion(0,.327,1.353,.117,self.coat,self.orn)
            if self.id=='PRT':
                for i in range(4):self.band((0,.019,1.146+i*.078),(.363,.304,.019),WHITE)
            for k in (-1,1):
                self.pipe([(k*.213,.144,1.53,.036),(k*.282,.228,1.384,.037),
                           (k*.233,.24,1.054,.031)],self.orn,T)
        elif self.id=='TUR':
            self.bar((0,d+.024,1.344),(.134,.042,.487),WHITE)
            for k in (-1,1):
                self.bar((k*.086,d+.051,1.35),(.028,.039,.461),GOLD,T,k*.039)
            for i in range(4):self.spot(0,d+.041,1.183+i*.097,.022,RED,T)
            self.band((0,.003,1.084),(.251,.23,.044),RED)
        else:
            self.band((0,.003,1.54),(.222,.198,.066),self.trim)
            self.patch([(-.146,1.381),(.147,1.384),(.183,.942),(-.172,.933)],.19,.066,WHITE)
            for k in (-1,1):
                self.bar((k*.119,.185,1.479),(.044,.045,.243),WHITE)
                for i in range(3):self.spot(k*(.054+.037*i),.235,1.09+.061*i,.039,self.trim,T)

    def arm(self,side,k):
        joint='arm'+side
        x=self.pts[joint][1][0]
        if self.snow:
            self.pipe([(k*.237,0,1.135,.059),(k*.478,.061,1.139,.058),
                       (k*.698,.183,1.049,.039)],'6d4332',joint)
            self.oval((k*.714,.196,1.037),(.113,.149,.124),self.coat,joint)
            self.oval((k*.766,.188,1.141),(.061,.08,.063),self.trim,joint)
            return
        arm=(joint,'elbow'+side,1.22,.177)
        q=.119 if self.r>.28 else .099
        self.rings([(x,0,.983,q*.771,q*.742),(x,0,1.117,q*.941,q),
            (x,0,1.232,q*.836,q*.928),(x,0,1.415,q,q),
            (x,0,1.516,q,q),(x,0,1.598,q*.543,q*.556)],self.skin,arm,(11,8,6))
        self.oval((x,0,1.476),(q*1.159,q*1.151,.159),self.coat,joint)
        if self.armor:
            self.oval((x,0,1.534),(q*1.431,q*1.426,.121),self.trim,joint)
            self.band((x,0,1.484),(q*1.424,q*1.401,.021),self.orn,joint)
        self.band((x,0,1.35),(q*1.146,q*1.124,.043),self.trim,joint)
        self.band((x,0,1.064),(q*1.058,q*1.066,.071),self.coat,arm)
        self.band((x,0,1.015),(q*1.075,q*1.071,.019),self.orn,arm)
        self.oval((x,.025,.933),(q*1.071,.116,.116),self.skin,arm)
        self.oval((x-k*q*.826,.086,.943),(.047,.06,.076),self.shade,arm,(7,5,0))
        if self.lod<2:
            for i in [-1,0,1]:
                self.oval((x+i*.047,.087,.888),(.031,.051,.041),self.skin,arm,(7,5,0),4)

    def leg(self,side,k):
        if self.snow:return
        joint='leg'+side
        x=self.pts[joint][1][0]
        leg=(joint,'knee'+side,.53,.194)
        q=.127 if self.r>.28 else .106
        cloth=self.skin if self.linen else self.shade if self.id=='CHN' else INK
        boot=self.shade if self.linen or self.id=='CHN' else '39283a'
        self.rings([(x,0,.152,q*.74,q*.78),(x,0,.322,q*.92,q),
             (x,0,.526,q*.894,q*.821),(x,.012,.716,q*1.089,q*1.205),
             (x,0,.896,q*1.059,q*1.166),(x,0,.979,q*.927,q)],cloth,leg,(11,8,6))
        self.band((x,0,.269),(q*.997,q*1.015,.116),boot,leg)
        self.band((x,0,.375),(q*1.068,q*1.065,.024),self.orn,leg)
        if self.linen:
            for j in range(3):self.band((x,0,.488+j*.116),(q*1.101,q*1.366,.046),WHITE,leg)
        elif self.armor:self.oval((x,.091,.545),(.096,.052,.098),self.trim,leg)
        foot='foot'+side
        self.rings([(x,.061,.048,q,.181),(x,.068,.106,q*1.029,.184),
              (x,.023,.189,q*.918,.138),(x,.01,.217,q*.661,.088)],boot,foot,(12,8,6),.644)
        self.band((x,.069,.032),(q*1.058,.191,.032),'231d35',foot,(12,8,6),.651)
        if self.lod<2:
            self.bar((x,.167,.161),(.127,.022,.021),self.orn,foot)


if __name__ == '__main__':
    selected = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else MODELS
    for code in selected:
        kit['export'](code,name=MODELS[code][0],sculpt=Villain,joints=joints(code))
