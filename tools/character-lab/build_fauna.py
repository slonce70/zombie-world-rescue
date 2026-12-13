"""Місцеві тварини для кампанії. Одиниця Blender дорівнює метру.
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/character-lab/build_fauna.py
"""
from math import sin, cos, pi
from pathlib import Path
import runpy
import sys
import bpy
from mathutils import Vector

LAB=Path(__file__).resolve().parent
kit=runpy.run_path(str(LAB/'build_world_cast.py'))
Sculpt=kit['cast']['Sculpt']
OUT=LAB.parents[1]/'assets'/'fauna'
OUT.mkdir(exist_ok=True,parents=True)
INK, IVORY, ROSE, GOLD='241c34','ffeed2','f38385','ffb326'
BODY,HEAD,TAIL='body','head','tail'
SIDES=(10,6)
SMALL=(7,5)
DETAIL=(6,0)
LEVELS=(5,3)

# Шия, голова, хвіст, стегна, суглоби. Зліва/справа з позиції моделі.
SPECS={
    'squirrels':((0,.079,.267),(0,.109,.339),(0,-.165,.213),
                 (.099,-.104,.206),(.062,.101,.21),.085),
    'dogs':((0,.161,.417),(0,.25,.542),(0,-.285,.49),
            (.131,-.241,.346),(.117,.188,.407),.183),
    'lynxes':((0,.219,.469),(0,.303,.628),(0,-.341,.562),
              (.162,-.218,.46),(.132,.228,.484),.252),
    'gulls':((0,.108,.307),(0,.171,.414),(0,-.213,.316),
             (.059,-.014,.203),None,.083),
    'tortoises':((0,.246,.183),(0,.326,.208),(0,-.274,.183),
                 (.174,-.218,.164),(.176,.173,.169),.085),
    'reindeer':((0,.282,1.022),(0,.593,1.45),(0,-.616,1.039),
                (.214,-.45,.836),(.187,.354,.845),.369),
    'foxes':((0,.161,.417),(0,.25,.542),(0,-.235,.413),
             (.131,-.241,.346),(.117,.188,.407),.183),
    'pandas':((0,.225,.502),(0,.334,.564),(0,-.447,.495),
              (.188,-.25,.354),(.198,.19,.396),.157),
    'chickens':((0,.121,.305),(0,.187,.435),(0,-.134,.361),
                (.069,0,.196),None,.083),
    'cats':((0,.139,.31),(0,.212,.405),(0,-.243,.324),
            (.104,-.158,.236),(.095,.147,.278),.135),
    'hares':((0,.099,.293),(0,.17,.354),(0,-.215,.218),
             (.131,-.139,.182),(.077,.101,.221),.103),
    'camels':((0,.526,1.228),(0,1.015,2.104),(0,-.701,1.26),
              (.257,-.478,1.009),(.242,.481,1.062),.477),
}

def pivots(name):
    neck,head,tail,hind,front,height=SPECS[name]
    joints={BODY:(None,(0,0,0)), 'neck':(BODY,neck), HEAD:('neck',head), TAIL:(BODY,tail)}
    for side,s in (('L',-1),('R',1)):
        if name=='gulls':
            joints['wing'+side]=(BODY,(s*.117,.131,.361))
        for idx,pos in enumerate((hind,front)):
            if not pos: continue
            x,y,z=pos
            prefix='front' if idx else 'back'
            joints[prefix+side]=(BODY,(x*s,y,z))
            joints[prefix+'Ankle'+side]=(prefix+side,(x*s,y,height))
    return joints

class Fauna(Sculpt):
    pipe=kit['Guardian'].pipe

    def __init__(self,name,lod):
        super().__init__(False,lod)
        self.name=name

    def eyes(self,x,y,z,r,iris):
        for s in (-1,1):
            self.oval((s*x,y,z),(r,.862*r,r*1.078),iris,HEAD,SMALL,LEVELS)
            self.oval((s*x,y+r*.377,z),(.691*r,.713*r,.847*r),INK,HEAD,(7,0),LEVELS)
            self.oval((s*x-.142*r,y+r*1.003,z+.226*r),(.221*r,.282*r,.267*r),'ffffff',HEAD,DETAIL,(4,0))

    def face(self):
        getattr(self,self.name)()

    def hair_and_hat(self): pass
    def clothing(self): pass
    def arm(self,side,sign): pass

    FEET={
        'chickens':(.022,'ee8e26',GOLD),'cats':(.036,'bf591d',IVORY),
        'hares':(.052,'907c71',IVORY),'camels':(.084,'aa6336','4e342d'),
        'squirrels':(.03,'b84919','793026'),'dogs':(.057,'ad5c2a',IVORY),
        'lynxes':(.064,'c38237','533021'),'gulls':(.021,'fd8b2a','ee731e'),
        'tortoises':(.057,'599654','739e56'),'reindeer':(.071,'824622',INK),
        'foxes':(.054,'592831','332232'),'pandas':(.091,'29243a','241e35'),
    }

    def leg(self,side,sign):
        *_,hind,front,height=SPECS[self.name]
        foot,pelt,toe=self.FEET[self.name]
        for j,pos in enumerate((hind,front)):
            if not pos: continue
            prefix='front' if j else 'back'
            upper=prefix+side
            low=prefix+'Ankle'+side
            x,y,z=pos
            x*=sign
            hock=(-.39 if j==0 else .19)*foot
            self.rings([(x,y,foot,.58*foot,.733*foot),
                        (x,y+hock,height*.785,.837*foot,.785*foot),
                        (x,y+hock,height,.861*foot,1.077*foot),
                        (x,y,height*1.112,.677*foot,.873*foot),
                        (x,y,z,1.638*foot,1.811*foot)],pelt,(upper,low,height,foot*1.74),SMALL,
                       names=(range(5),[0,2,4]))
            if self.name in ('chickens','gulls'):
                for i in (-1,0,1):
                    self.pipe([(x,y,.028,.018),(x+i*.031,y+.055,.014,.012),
                               (x+i*.043,y+.087-abs(i)*.018,.012,.007)],toe,low,(5,3))
            else:
                self.oval((x,y+.446*foot,foot),(.993*foot,1.538*foot,foot),toe,low,SMALL,LEVELS)
                if self.name=='reindeer':
                    self.oval((x,y,.734),(.137,.133,.281),'9a572e',upper,(8,6),(6,3))
                    self.band((x,y,.162),(.069,.081,.05),IVORY,low,SMALL)
                if self.name=='camels':
                    self.oval((x,y+.016,.91),(.141,.172,.315),'b87948',upper,(8,6),(6,3))
                    self.band((x,y,.142),(.077,.088,.052),'f4bf72',low,SMALL)
                if self.name=='hares' and not j:
                    self.oval((x,y,.146),(.092,.123,.119),'9f8b79',upper,(11,6),(6,4))

    def chickens(self):
        self.oval((0,0,.283),(.207,.256,.181),'ffe7b0',BODY,(14,8),(8,5))
        self.oval((0,.166,.385),(.122,.144,.171),IVORY,'neck',SIDES,LEVELS)
        self.oval((0,.209,.499),(.137,.133,.132),'fff9dd',HEAD,(13,8),(7,4))
        self.eyes(.075,.317,.518,.026,INK)
        self.pipe([(0,.301,.469,.056),(0,.357,.474,.046),(0,.413,.448,.007)],GOLD,HEAD,SMALL)
        self.oval((0,.316,.414),(.041,.039,.061),'de2636',HEAD,SMALL,LEVELS)
        for i in (-1,0,1):
            self.oval((0,.198+i*.062,.625-abs(i)*.017),(.036,.054,.064),'ed2931',HEAD,SMALL,LEVELS)
            self.pipe([(i*.048,-.119,.333,.077),(i*.046,-.25,.428,.079),
                       (i*.056,-.349,.519-abs(i)*.058,.031)],'d38844' if i else '6b3b32',TAIL,SMALL)
        for side in (-1,1):
            self.oval((side*.172,-.034,.297),(.069,.181,.113),'eab669',BODY,SIDES,LEVELS)
            for i in range(3):
                self.oval((side*.227,-.101+i*.058,.307-i*.017),(.021,.055,.036),IVORY,BODY,DETAIL,(4,0))

    def cats(self):
        fur='de7a28'
        self.oval((0,0,.269),(.168,.277,.162),fur,BODY,(14,8),(8,5))
        self.oval((0,.176,.354),(.13,.135,.173),IVORY,'neck',SIDES,LEVELS)
        self.oval((0,.258,.476),(.178,.162,.152),'e68a38',HEAD,(15,9),(8,5))
        self.eyes(.078,.39,.491,.039,'46955f')
        for s in (-1,1):
            self.rings([(s*.101,.251,.554,.078,.062),(s*.125,.22,.631,.057,.044),
                        (s*.168,.202,.711,.011,.014)],fur,HEAD,SMALL)
            self.patch([(s*.085,.598),(s*.167,.59),(s*.159,.676)],.272,.013,ROSE,HEAD)
            self.oval((s*.049,.39,.429),(.078,.052,.054),IVORY,HEAD,(9,6),(5,4))
            for j in range(3):
                self.pipe([(s*.118,.412,.419+j*.011,.006),(s*.246,.428,.374+j*.049,.002)],IVORY,HEAD,(4,0))
            for j in range(3):
                self.pipe([(s*.048,-.122+j*.107,.405,.022),(s*.114,-.115+j*.109,.357,.02),
                           (s*.137,-.108+j*.113,.304,.012)],'833e28',BODY,DETAIL)
        for i in (-1,0,1):
            self.oval((i*.036,.358,.568),(.013,.031,.038),'924029',HEAD,DETAIL,(5,0))
        self.oval((0,.441,.449),(.03,.022,.021),'793e44',HEAD,SMALL,LEVELS)
        self.band((0,.166,.354),(.148,.147,.029),'107e9b','neck',(11,6))
        self.oval((0,.314,.345),(.03,.035,.038),GOLD,'neck',SMALL,LEVELS)
        self.pipe([(0,-.183,.314,.061),(.071,-.326,.347,.051),(.14,-.393,.478,.049),
                   (.124,-.416,.584,.054),(.055,-.407,.658,.05)],'a34c29',TAIL,(8,6))
        self.pipe([(.063,-.41,.647,.054),(.012,-.413,.673,.045),(-.036,-.406,.641,.023)],IVORY,TAIL,SMALL)

    def hares(self):
        fur='a39187'
        self.oval((0,-.045,.23),(.179,.263,.195),fur,BODY,(14,8),(8,5))
        self.oval((0,.157,.295),(.127,.113,.132),IVORY,'neck',SIDES,LEVELS)
        self.oval((0,.171,.437),(.169,.173,.147),'bfaea1',HEAD,(14,8),(7,5))
        self.eyes(.093,.304,.461,.037,INK)
        self.oval((0,-.304,.253),(.099,.098,.097),'fff8e4',TAIL,SIDES,LEVELS)
        for s in (-1,1):
            self.oval((s*.056,.302,.391),(.083,.064,.061),IVORY,HEAD,SMALL,(6,3))
            self.oval((s*.101,.137,.681),(.073,.051,.23),fur,HEAD,(10,6),(8,5),s*.073)
            self.oval((s*.113,.171,.699),(.043,.023,.174),ROSE,HEAD,SMALL,(7,3),s*.063)
            self.oval((s*.141,.242,.425),(.026,.037,.021),'df977e',HEAD,DETAIL,(4,0))
        self.patch([(-.027,.426),(.027,.426),(0,.393)],.355,.018,'ac5256',HEAD)

    def camels(self):
        coat='d09148'
        self.oval((0,-.05,1.228),(.433,.832,.396),coat,BODY,(16,9),(9,5))
        self.oval((0,-.05,1.081),(.38,.738,.286),'efb867',BODY,(12,6),(6,3))
        for y in (-.37,.218):
            self.rings([(0,y,1.339,.386,.362),(0,y,1.562,.331,.326),
                        (0,y,1.799,.222,.241),(0,y-.031,1.887,.098,.097)],
                       coat,BODY,(13,7))
        self.rings([(0,.49,1.079,.238,.268),(0,.696,1.307,.223,.261),
                    (0,.814,1.486,.156,.198),(0,.838,1.792,.124,.161),
                    (0,.893,2.079,.154,.172),(0,1.054,2.184,.134,.116)],
                   'c68343',('neck',BODY,1.206,.39),(12,7))
        self.oval((0,1.082,2.163),(.198,.266,.214),coat,HEAD,(15,9),(8,5))
        self.oval((0,1.29,2.048),(.181,.216,.139),'ecb86d',HEAD,(13,7),(7,4))
        self.oval((0,1.351,2.008),(.149,.177,.084),'e7a159',HEAD,SIDES,LEVELS)
        self.eyes(.158,1.192,2.197,.05,INK)
        for s in (-1,1):
            self.oval((s*.165,.967,2.328),(.058,.055,.131),'ac663e',HEAD,SMALL,LEVELS,.054*s)
            self.oval((s*.091,1.468,2.079),(.027,.031,.024),'613931',HEAD,SMALL,LEVELS)
            self.pipe([(s*.092,1.248,2.254,.025),(s*.18,1.178,2.268,.021),
                       (s*.233,1.156,2.27,.011)],'432633',HEAD,DETAIL)
            self.oval((s*.084,1.362,1.959),(.073,.092,.032),'a86b41',HEAD,DETAIL,LEVELS)
            self.rings([(s*.367,-.054,1.092,.052,.566),(s*.356,-.054,1.458,.071,.572),
                        (s*.223,-.054,1.742,.098,.49)],'126279',BODY,SMALL,.32)
            self.bar((s*.412,-.055,1.112),(.035,1.134,.063),'f08a29',BODY)
            for i in range(5):
                x,y=s*.424,-.506+.211*i
                self.bar((x,y,1.258),(.033,.127,.148),'fff1d2',BODY)
                self.bar((s*.444,y,1.26),(.034,.079,.077),'ed6c20',BODY)
                self.oval((x,y,1.054),(.041,.045,.089),GOLD,BODY,DETAIL,LEVELS)
        self.oval((0,-.077,1.702),(.377,.524,.096),'c33d37',BODY,SIDES,LEVELS)
        self.oval((0,-.077,1.746),(.311,.449,.076),'efc37c',BODY,SIDES,LEVELS)
        for i in range(5):
            self.oval(((i-2)*.034,1.085,2.356),(.046,.092,.066+.024*(i%2)),
                      '99522d',HEAD,DETAIL,LEVELS)
        self.pipe([(0,-.71,1.389,.049),(.061,-.834,1.143,.047),
                   (.035,-.852,.799,.037),(.029,-.91,.612,.063)],'98512c',TAIL,SMALL)
        self.band((0,.91,1.944),(.164,.181,.036),'d43f22','neck',(10,6))
        self.oval((0,1.12,1.895),(.061,.049,.097),GOLD,'neck',SMALL,LEVELS)

    def squirrels(self):
        chestnut='c3521d'
        self.oval((0,-.045,.244),(.136,.214,.167),chestnut,BODY,(14,9),(8,5))
        self.oval((0,.094,.297),(.112,.127,.144),IVORY,'neck',SIDES,LEVELS)
        self.oval((0,.154,.401),(.147,.161,.129),'d56724',HEAD,(15,9),(7,5))
        self.oval((0,.268,.365),(.112,.097,.083),IVORY,HEAD,SIDES,LEVELS)
        self.eyes(.078,.278,.434,.038,INK)
        self.oval((0,.354,.386),(.039,.023,.024),INK,HEAD,SMALL,LEVELS)
        for s in (-1,1):
            self.oval((s*.106,.159,.371),(.062,.074,.073),'f08835',HEAD,SMALL,LEVELS)
            self.pipe([(s*.079,.107,.497,.056),(s*.089,.078,.587,.044),
                       (s*.109,.038,.643,.003)],chestnut,HEAD,SMALL)
            self.oval((s*.088,.127,.546),(.03,.025,.049),ROSE,HEAD,DETAIL,(5,0))
            self.bar((s*.018,.355,.331),(.031,.025,.036),IVORY,HEAD)
            self.oval((s*.088,-.106,.192),(.071,.125,.121),'a33b1d','backL' if s<0 else 'backR',SMALL,LEVELS)
        self.pipe([(0,-.191,.191,.058),(.009,-.296,.271,.102),(.021,-.367,.412,.129),
                   (.035,-.368,.554,.136),(.016,-.307,.666,.119),(0,-.187,.693,.091),
                   (-.03,-.104,.619,.046),(-.045,-.111,.582,.012)],'ad411f',TAIL,SIDES)
        for s in (-1,1):
            self.pipe([(.08*s,-.257,.32,.017),(.11*s,-.298,.435,.047),(.115*s,-.297,.536,.049),
                       (.094*s,-.222,.619,.041),(.039*s,-.136,.632,.02)],'ee8638',TAIL,DETAIL)

    def canid(self,fox):
        c='e65721' if fox else 'bc7439'
        black='322337'
        self.oval((0,-.038,.422),(.206,.379,.226),c,BODY,(15,9),(8,5))
        self.oval((0,.202,.478),(.19,.178,.227),IVORY,'neck',SIDES,(7,4))
        self.rings([(0,.226,.516,.153,.104),(0,.308,.593,.198,.162),
                    (0,.329,.718,.196,.181),(0,.269,.778,.138,.114)],c,HEAD,(14,8))
        for s in (-1,1):
            if fox:
                self.pipe([(s*.132,.248,.707,.084),(s*.168,.247,.819,.071),
                           (s*.194,.184,.922,.033)],c,HEAD,SMALL)
                self.pipe([(s*.187,.209,.896,.041),(s*.208,.169,.969,.004)],black,HEAD,SMALL)
                self.patch([(s*.105,.765),(s*.208,.775),(s*.183,.881)],.302,.022,'6a2733',HEAD)
                self.pipe([(s*.023,.491,.555,.057),(s*.125,.438,.572,.08),
                           (s*.211,.341,.588,.059),(s*.271,.231,.638,.006)],IVORY,HEAD,SMALL)
                self.oval((.098*s,.486,.713),(.049,.021,.022),IVORY,HEAD,SMALL,LEVELS)
            else:
                self.pipe([(.139*s,.279,.735,.077),(.2*s,.228,.671,.09),
                           (.224*s,.198,.532,.084),(.213*s,.236,.469,.056)],'612d20',HEAD,SIDES)
                self.oval((s*.146,-.137,.528),(.073,.17,.091),'613225',BODY,SMALL,LEVELS)
                self.oval((s*.088,.253,.735),(.114,.129,.072),'713827',HEAD,SMALL,LEVELS)
            self.oval((s*.054,.502,.557),(.091,.123,.074),IVORY,HEAD,SIDES,LEVELS)
        self.eyes(.094,.479,.66,.041,INK if fox else '7b4b28')
        self.oval((0,.612,.588),(.064,.044,.045),black,HEAD,SMALL,LEVELS)
        if fox:
            self.pipe([(0,-.271,.49,.071),(.062,-.439,.465,.118),(.084,-.621,.392,.149),
                       (.059,-.796,.449,.131)],c,TAIL,(12,6))
            self.pipe([(.063,-.771,.446,.14),(.049,-.892,.512,.103),
                       (.057,-1.023,.666,.014)],IVORY,TAIL,SIDES)
            self.band((0,.218,.476),(.223,.209,.032),'b21c32','neck',(13,7))
            self.jingle()
        else:
            self.pipe([(0,-.315,.517,.072),(.031,-.512,.618,.061),(.03,-.554,.772,.049),
                       (-.013,-.509,.831,.027)],c,TAIL,SMALL)
            self.oval((0,.531,.48),(.048,.067,.039),ROSE,HEAD,SMALL,LEVELS)
            self.band((0,.202,.479),(.218,.215,.049),'19688a','neck',SIDES)
            self.patch([(-.149,.507),(.142,.507),(.019,.292)],.409,.049,'117aa1','neck')
            self.jingle()

    def jingle(self):
        self.oval((0,.444,.462),(.051,.042,.054),GOLD,'neck',SMALL,LEVELS)
        self.oval((0,.482,.455),(.013,.009,.012),INK,'neck',DETAIL,(4,0))

    def dogs(self): self.canid(False)
    def foxes(self): self.canid(True)

    def lynxes(self):
        fur='d59147'
        self.oval((0,0,.543),(.216,.414,.234),fur,BODY,(14,9),(9,5))
        self.oval((0,.216,.636),(.211,.199,.234),IVORY,'neck',SIDES,LEVELS)
        self.oval((0,.365,.782),(.228,.209,.192),fur,HEAD,(16,9),(9,5))
        self.eyes(.108,.521,.792,.054,'a9c431')
        for s in (-1,1):
            self.rings([(s*.127,.31,.887,.111,.084),(s*.19,.316,1.031,.048,.045),
                        (s*.196,.297,1.072,.022,.018)],'8d411e',HEAD,SMALL)
            self.patch([(.094*s,.947),(.223*s,.927),(.189*s,1.036)],.373,.017,'f68c6e',HEAD)
            self.pipe([(s*.192,.295,1.014,.042),(s*.205,.277,1.085,.024),
                       (s*.207,.237,1.18,.003)],INK,HEAD,SMALL)
            self.pipe([(s*.147,.417,.774,.064),(s*.202,.394,.687,.084),
                       (s*.269,.366,.591,.015)],IVORY,HEAD,SMALL)
            self.oval((s*.062,.538,.686),(.093,.066,.071),IVORY,HEAD,SIDES,LEVELS)
            self.pipe([(s*.042,.557,.735,.008),(s*.086,.533,.709,.014),(s*.143,.481,.646,.013)],INK,HEAD,DETAIL)
            for i in range(-2,3):
                for j in range(2):
                    y=.117*i+.033*j
                    x=.206*(1-(y/.42)**2-.091*j)**.5
                    self.oval((s*x,y,.506+.112*j),(.026,.017+.024*(i%2),.034),'60352e',BODY,DETAIL,(4,0))
        self.oval((0,.609,.706),(.038,.03,.024),'793234',HEAD,SMALL,LEVELS)
        self.pipe([(0,-.379,.608,.071),(.047,-.503,.53,.069),(.088,-.549,.412,.052)],fur,TAIL,SMALL)
        self.oval((.088,-.552,.414),(.059,.066,.087),INK,TAIL,SMALL,LEVELS)

    def reindeer(self):
        fur='8e4a2d'
        self.oval((0,0,.957),(.338,.624,.289),fur,BODY,(16,9),(8,5))
        self.oval((0,-.389,.931),(.317,.316,.311),'ae6843',BODY,SIDES,LEVELS)
        self.rings([(0,.334,.899,.256,.256),(0,.441,1.169,.272,.313),
                    (0,.618,1.352,.198,.181),(0,.673,1.573,.144,.171)],IVORY,'neck',(14,7))
        self.oval((0,.728,1.619),(.198,.23,.191),'be7749',HEAD,(14,9),(8,5))
        self.oval((0,.913,1.566),(.164,.236,.145),'ba693d',HEAD,SIDES,LEVELS)
        self.oval((0,1.106,1.52),(.132,.126,.089),IVORY,HEAD,SIDES,LEVELS)
        self.oval((0,1.176,1.581),(.081,.069,.056),INK,HEAD,SIDES,LEVELS)
        self.eyes(.138,.859,1.657,.043,INK)
        self.band((0,.517,1.232),(.272,.265,.069),'b61e30','neck',SIDES)
        self.oval((0,.781,1.225),(.068,.063,.078),GOLD,'neck',SMALL,LEVELS)
        for s in (-1,1):
            self.oval((.226*s,.62,1.698),(.144,.079,.081),fur,HEAD,SIDES,LEVELS,lean=.059*s)
            self.oval((.232*s,.671,1.696),(.094,.043,.052),'f4b997',HEAD,SMALL,LEVELS)
            self.pipe([(.114*s,.682,1.751,.057),(.189*s,.617,1.967,.049),(.33*s,.544,2.053,.052),
                       (.486*s,.514,2.201,.035),(.545*s,.47,2.434,.009)],'c99552',HEAD,SMALL)
            self.pipe([(.209*s,.611,1.984,.036),(.192*s,.627,2.171,.029),
                       (.221*s,.687,2.32,.006)],'d8aa6a',HEAD,SMALL)
            self.pipe([(.34*s,.543,2.055,.043),(.358*s,.554,2.259,.029),
                       (.32*s,.512,2.451,.007)],'e4bd7b',HEAD,SMALL)
            for i in range(5):
                self.oval((.294*s,-.369+i*.132,1.083+(.029*(i%2))),(.026,.043,.029),IVORY,BODY,DETAIL,(5,0))
        self.oval((0,-.689,1.027),(.109,.13,.087),IVORY,TAIL,SMALL,LEVELS)

    def pandas(self):
        ink='2a2339'
        self.oval((0,-.115,.431),(.319,.408,.322),IVORY,BODY,(16,9),(9,6))
        self.oval((0,.177,.49),(.321,.239,.296),ink,BODY,(14,9),(8,6))
        self.oval((0,.294,.512),(.209,.208,.223),ink,'neck',SIDES,LEVELS)
        self.oval((0,.414,.684),(.317,.258,.255),'fff8df',HEAD,(18,10),(10,6))
        for s in (-1,1):
            x=.244*s
            self.oval((x,.389,.874),(.117,.088,.122),ink,HEAD,SIDES,(7,4))
            self.oval((x,.443,.877),(.074,.042,.078),'453047',HEAD,SMALL,LEVELS)
            self.oval((.142*s,.608,.697),(.092,.059,.117),ink,HEAD,SIDES,(7,4),lean=-.049*s)
            self.oval((.126*s,.659,.715),(.037,.021,.036),'b58952',HEAD,SMALL,LEVELS)
            self.oval((.063*s,.635,.606),(.117,.081,.068),IVORY,HEAD,SIDES,LEVELS)
            self.oval((.214*s,.594,.615),(.071,.024,.026),'ea8f77',HEAD,DETAIL,(4,0))
            self.oval((.186*s,-.273,.329),(.163,.237,.212),ink,'backL' if s<0 else 'backR',SIDES,LEVELS)
            self.oval((.227*s,.223,.35),(.132,.144,.239),ink,'frontL' if s<0 else 'frontR',SIDES,LEVELS)
        self.eyes(.126,.674,.717,.029,'17152a')
        self.oval((0,.712,.642),(.067,.043,.042),INK,HEAD,SIDES,LEVELS)
        self.oval((0,.683,.558),(.05,.024,.024),'592237',HEAD,SMALL,LEVELS)
        self.oval((0,-.483,.441),(.101,.089,.073),IVORY,TAIL,SMALL,LEVELS)

    def tortoises(self):
        moss='44876a'
        brown='7c4527'
        self.rings([(0,0,.128,.213,.282),(0,0,.186,.259,.346),
                    (0,0,.286,.232,.314),(0,-.017,.371,.181,.227),
                    (0,-.023,.438,.064,.108)],brown,BODY,(16,9))
        self.band((0,0,.192),(.267,.358,.031),'f3c562',BODY,(18,10))
        for i in range(9):
            a=2*pi*i/9
            x=.174*sin(a)
            y=.238*cos(a)
            self.oval((x,y,.303),(.089,.094,.084),'ba7532',BODY,(8,6),LEVELS)
            self.oval((x*1.16,y*1.16,.33),(.057,.062,.032),'ffbf48',BODY,DETAIL,(4,0))
        for i in (-1,0,1):
            self.oval((0,i*.133,.419-.036*abs(i)),(.116,.113,.044),'dd9132',BODY,(8,6),LEVELS)
        self.oval((0,.308,.187),(.089,.116,.085),moss,'neck',SIDES,LEVELS)
        self.oval((0,.394,.252),(.125,.138,.119),'6dae69',HEAD,(14,9),(8,5))
        self.eyes(.081,.486,.272,.035,INK)
        self.oval((0,.499,.206),(.084,.048,.048),'ffc956',HEAD,SMALL,LEVELS)
        self.pipe([(0,-.287,.193,.041),(0,-.392,.139,.014)],moss,TAIL,SMALL)

    def gulls(self):
        gray='99b0c9'
        self.oval((0,-.032,.294),(.173,.345,.148),'eaf2ff',BODY,(14,9),(8,5))
        self.oval((0,.164,.323),(.127,.151,.173),'fafbf7','neck',SIDES,LEVELS)
        self.oval((0,.234,.476),(.119,.141,.129),'fffcf0',HEAD,(12,9),(8,5))
        self.eyes(.084,.326,.494,.029,INK)
        self.pipe([(0,.334,.455,.049),(0,.46,.437,.037),(0,.511,.428,.021),
                   (0,.524,.406,.011)],GOLD,HEAD,SMALL)
        self.oval((0,.495,.421),(.025,.01,.021),'d02b27',HEAD,DETAIL,LEVELS)
        for i in (-1,0,1):
            self.oval((i*.054,-.346,.318),(.041,.193,.028),'fafbf7',TAIL,(9,5),(5,3),lean=.027*i)
        for side,s in (('L',-1),('R',1)):
            wing='wing'+side
            self.oval((s*.139,-.047,.339),(.088,.286,.107),gray,wing,(14,7),(6,4))
            self.oval((s*.126,-.278,.332),(.088,.173,.068),INK,wing,SMALL,LEVELS)
            for i in range(3):
                self.oval((s*(.071+.05*i),-.317+.021*i,.376),(.033,.122,.021),'eff9ff',wing,DETAIL,(4,0))


def export(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    actor = bpy.data.objects.new(name, bpy.data.armatures.new(name+'Rig'))
    bpy.context.scene.collection.objects.link(actor)
    bpy.context.view_layer.objects.active = actor
    actor.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(parent,location) in pivots(name).items():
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
    for lod in range(2):
        model = Fauna(name,lod).finish(actor,paint)
        bpy.ops.object.select_all(action='DESELECT')
        actor.select_set(True)
        model.select_set(True)
        path = OUT / f'{name}-{lod}.glb'
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
            export_animations=False, export_texcoords=False, export_vertex_color='ACTIVE',
            export_all_vertex_colors=False, export_yup=True, export_skins=True)
        model.hide_render = lod>0
        model.hide_set(lod>0)
        print(f'{name} LOD{lod}: {len(model.data.polygons)} triangles, {len(model.data.vertices)} vertices, {path.stat().st_size} bytes')
    bpy.ops.object.select_all(action='DESELECT')
    actor.select_set(True)
    bpy.context.view_layer.objects.active = actor
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID'
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_distance = 4.65 if name in ('camels','reindeer') else 1.83
            space.region_3d.view_location = (0,0,1.245 if name in ('camels','reindeer') else .402)
            space.region_3d.view_rotation = Vector((1.2,-4,-.54)).to_track_quat('-Z','Y')
            space.region_3d.view_perspective='PERSP'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(LAB / f'{name}.blend'),compress=True)


if __name__ == '__main__':
    selected=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else SPECS
    for species in selected:
        export(species)
