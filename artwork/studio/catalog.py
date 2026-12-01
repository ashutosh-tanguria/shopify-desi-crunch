import json
from pathlib import Path
P=json.loads((Path(__file__).resolve().parents[2]/'catalogue/products.json').read_text())
# handle: (pack colour, backdrop, headline lines, subline, Devanagari)
LOOK={
'himalayan-salt-makhana':('#E9B8A6','#B9806C',['HIMALAYAN','SALT'],'Roasted makhana','मखाना'),
'peri-peri-makhana':('#B22A17','#5E160C',['PERI','PERI'],'Roasted makhana','मखाना'),
'creamy-pepper-makhana':('#E8DFC6','#8D7A58',['CREAMY','PEPPER'],'Roasted makhana','मखाना'),
'mint-masala-makhana':('#2C6A47','#173B28',['MINT','MASALA'],'Roasted makhana','पुदीना मखाना'),
'tandoori-tadka-makhana':('#C34C16','#63220A',['TANDOORI','TADKA'],'Roasted makhana','तंदूरी तड़का'),
'chana-jor-garam':('#E3A21C','#6E4308',['CHANA','JOR','GARAM'],'Spiced flattened chickpeas','चना जोर गरम'),
'bombay-chivda':('#1D5B63','#0E2F35',['BOMBAY','CHIVDA'],'Poha and peanut mix','चिवड़ा'),
'moong-dal-crunch':('#CDB534','#5F5412',['MOONG','DAL'],'Crunchy salted lentils','मूंग दाल'),
'masala-methi-mix':('#52611F','#272F0C',['MASALA','METHI'],'Fenugreek namkeen mix','मसाला मेथी'),
'khatta-meetha':('#8C2C4A','#451323',['KHATTA','MEETHA'],'Sweet and sour namkeen','खट्टा मीठा'),
'jowar-masala-puffs':('#E0602A','#6D290D',['JOWAR','PUFFS'],'Masala millet puffs','ज्वार'),
'ragi-chilli-chips':('#6C2032','#340D17',['RAGI','CHILLI'],'Millet chips','रागी'),
'bajra-jeera-bites':('#7B856D','#3B4232',['BAJRA','JEERA'],'Millet bites','बाजरा जीरा'),
'millet-chaat-crisps':('#57397A','#2A1A3D',['MILLET','CHAAT'],'Tangy millet crisps','चाट'),
'choco-almond-bar':('#3A2219','#8A5A38',['CHOCO','ALMOND'],'Date and oat bar','चॉको बादाम'),
'peanut-jaggery-bar':('#B87419','#5B3607',['PEANUT','JAGGERY'],'Peanut and oat bar','गुड़ मूंगफली'),
'coconut-cacao-bar':('#DCCFBB','#7E6A52',['COCONUT','CACAO'],'Date and oat bar','नारियल'),
'coffee-cashew-bar':('#6A4934','#2F1F14',['COFFEE','CASHEW'],'Date and oat bar','कॉफ़ी काजू'),
'masala-cashews':('#93271A','#48100A',['MASALA','CASHEWS'],'Spiced whole cashews','मसाला काजू'),
'nutty-delight-trail-mix':('#254A39','#10261C',['NUTTY','DELIGHT'],'Nut and seed trail mix','मेवा'),
'salted-almonds':('#3B5A7E','#1B2C41',['SALTED','ALMONDS'],'Roasted whole almonds','बादाम'),
'cranberry-seed-mix':('#98193A','#4A0A1C',['CRANBERRY','SEED'],'Fruit, seed and almond mix','मेवा'),
'besan-laddoo':('#EBA615','#7C5205',['BESAN','LADDOO'],'Cardamom gram-flour sweet','बेसन लड्डू'),
'til-gur-bites':('#87582A','#41280F',['TIL','GUR'],'Sesame and jaggery bites','तिल गुड़'),
'coconut-nariyal-bites':('#EBE4D5','#8F826A',['COCONUT','NARIYAL'],'Coconut sweet bites','नारियल'),
'cardamom-oat-granola':('#6C8D9F','#31454F',['CARDAMOM','GRANOLA'],'Oat and almond clusters','इलायची'),
'cocoa-millet-muesli':('#49302B','#201412',['COCOA','MUESLI'],'Millet, oats and raisins','कोको'),
'fruit-nut-porridge':('#C7896A','#6B4330',['FRUIT & NUT','PORRIDGE'],'Oats, dates and almonds','नाश्ता'),
'the-chai-club-hamper':('#1D3A31','#0C1C17',['THE CHAI','CLUB'],'A hamper for tea time','तोहफ़ा'),
'the-grand-desi-hamper':('#591521','#2A080E',['THE GRAND','DESI'],'The big celebration hamper','तोहफ़ा'),
}
def items():
    out=[]
    for p in P['products']:
        c,bg,lines,sub,hi=LOOK[p['handle']]
        out.append({**p,'color':c,'backdrop':bg,'lines':lines,'sub':sub,'hindi':hi})
    return out
import os
# Folder holding the original OFL TTF files (download from Google Fonts).
FD=Path(os.environ.get('DC_FONT_DIR',Path(__file__).resolve().parent/'ttf'))
FONTS=[('BS',FD/'BigShoulders-Bold.ttf','700'),('IS',FD/'InstrumentSans-Regular.ttf','500'),('IS',FD/'InstrumentSans-Bold.ttf','700'),('DV',FD/'Poppins-Medium.ttf','500')]
