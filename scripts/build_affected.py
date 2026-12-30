"""Builds data/affected.json: the provinces hit by violence in conflicts where nobody maps control town by town.
Run by hand after a change in A: python scripts/build_affected.py <ne_10m_admin_1_states_provinces.geojson from Natural Earth>
A: conflict -> [kind, label, since, {country: provinces}]. Kinds: jih Islamist groups, gang gangs and cartels, reb rebels and separatists, com communities, state two armies."""
import json, os, sys
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
A = {
 'nigeria': [['jih', 'Boko Haram and ISWAP', '2022-01-01', {'NGA': ['Borno', 'Yobe', 'Adamawa'], 'CMR': ['Extrême-Nord'], 'TCD': ['Lac'], 'NER': ['Diffa']}],
   ['gang', 'Armed gangs, kidnappings', '2022-01-01', {'NGA': ['Zamfara', 'Katsina', 'Sokoto', 'Kaduna', 'Niger', 'Kebbi', 'Kwara']}], ['com', 'Farmers and herders', '2022-01-01', {'NGA': ['Plateau', 'Benue', 'Nassarawa', 'Taraba']}]],
 'cameroon': [['reb', 'Anglophone separatists', '2022-01-01', {'CMR': ['Nord-Ouest', 'Sud-Ouest']}]],
 'sahel': [['jih', 'JNIM and Islamic State', '2022-01-01', {'BFA': ['Soum', 'Loroum', 'Yatenga', 'Oudalan', 'Séno', 'Yagha', 'Gourma', 'Komondjari', 'Tapoa', 'Kompienga', 'Sanmatenga', 'Bam', 'Namentenga', 'Gnagna', 'Banwa', 'Kossi', 'Sourou', 'Mou Houn', 'Nayala', 'Koulpélogo'], 'NER': ['Tillabéri', 'Tahoua', 'Dosso'], 'BEN': ['Alibori', 'Atakora'], 'TGO': ['Savanes']}]],
 'southsudan': [['reb', 'Army, opposition and local militias', '2022-01-01', {'SDS': ['Jonglei', 'Upper Nile', 'Unity', 'Central Equatoria', 'Western Equatoria', 'Warrap']}]],
 'mozambique': [['jih', 'Islamic State in Mozambique', '2022-01-01', {'MOZ': ['Cabo Delgado']}]],
 'iraq': [['jih', 'Remnants of the Islamic State', '2022-01-01', {'IRQ': ["At-Ta'mim", 'Diyala', 'Sala ad-Din']}], ['state', 'Iranian and militia strikes on Kurdistan', '2022-01-01', {'IRQ': ['Arbil', 'As-Sulaymaniyah']}]],
 'balochistan': [['reb', 'Baloch insurgents', '2022-01-01', {'PAK': ['Baluchistan'], 'IRN': ['Sistan and Baluchestan']}]],
 'afpak': [['jih', 'Pakistani Taliban and Islamic State', '2022-01-01', {'PAK': ['K.P.', 'F.A.T.A.']}], ['state', 'Border fighting and Pakistani air strikes', '2025-10-09', {'AFG': ['Nangarhar', 'Khost', 'Paktika', 'Kunar', 'Paktya', 'Kandahar']}]],
 'haiti': [['gang', 'Gangs of Viv Ansanm and others', '2022-01-01', {'HTI': ['Ouest', "L'Artibonite", 'Centre']}]],
 'mexico': [['gang', 'Fighting between cartels', '2022-01-01', {'MEX': ['Sinaloa', 'Michoacán', 'Guerrero', 'Jalisco', 'Guanajuato', 'Tamaulipas', 'Baja California', 'Chihuahua', 'Chiapas', 'Zacatecas', 'Colima', 'Sonora', 'Morelos']}]],
 'colombia': [['reb', 'ELN, FARC dissidents and Clan del Golfo', '2022-01-01', {'COL': ['Arauca', 'Norte de Santander', 'Cauca', 'Nariño', 'Valle del Cauca', 'Putumayo', 'Caquetá', 'Guaviare', 'Chocó', 'Antioquia', 'Bolívar']}]],
 'ecuador': [['gang', 'Drug gangs', '2023-01-01', {'ECU': ['Guayas', 'Los Rios', 'El Oro', 'Manabi', 'Esmeraldas', 'Santa Elena', 'Sucumbios']}]],
 'venezuela': [['reb', 'ELN and other armed groups', '2022-01-01', {'VEN': ['Apure', 'Táchira', 'Zulia', 'Bolívar', 'Amazonas']}]],
 'papua': [['reb', 'Papuan separatists', '2022-01-01', {'IDN': ['Papua', 'Papua Barat']}]],
 'thaicam': [['state', 'Border provinces shelled in 2025', '2025-05-28', {'THA': ['Si Sa Ket', 'Surin', 'Buri Ram', 'Ubon Ratchathani', 'Sa Kaeo', 'Trat'], 'KHM': ['Preah Vihéar', 'Otdar Mean Chey', 'Bântéay Méanchey', 'Batdâmbâng', 'Pouthisat', 'Kaôh Kong']}]],
 'neindia': [['com', 'Meitei and Kuki, older insurgencies', '2023-05-03', {'IND': ['Manipur']}]],
 'philippines': [['jih', 'Clans and Islamist splinter groups', '2022-01-01', {'PHL': ['Maguindanao', 'Lanao del Sur', 'Basilan', 'Sulu', 'Cotabato', 'Sultan Kudarat']}]],
 'sthailand': [['reb', 'Malay separatists (BRN)', '2022-01-01', {'THA': ['Pattani', 'Yala', 'Narathiwat', 'Songkhla']}]],
 'cht': [['com', 'Armed hill groups, Rohingya camps', '2022-01-01', {'BGD': ['Chittagong']}]],
 'honduras': [['gang', 'Gangs', '2022-01-01', {'HND': ['Cortés', 'Francisco Morazán', 'Atlántida', 'Yoro'], 'GTM': ['Guatemala', 'Izabal']}]],
 'peru': [['gang', 'Extortion and killings', '2023-01-01', {'PER': ['La Libertad', 'Lima', 'Lima Province', 'Callao', 'Piura']}], ['reb', 'Remnants of the Shining Path', '2022-01-01', {'PER': ['Ayacucho', 'Huancavelica', 'Junín']}]],
 'png': [['com', 'Tribal fighting', '2022-01-01', {'PNG': ['Enga', 'Southern Highlands', 'Western Highlands']}]],
 'cabinda': [['reb', 'Separatists (FLEC)', '2022-01-01', {'AGO': ['Cabinda']}]],
 'casamance': [['reb', 'Separatists (MFDC)', '2022-01-01', {'SEN': ['Ziguinchor', 'Sédhiou']}]],
 'kurds': [['reb', 'Turkish army and PKK, truce since 2025', '2022-01-01', {'IRQ': ['Dihok'], 'TUR': ['Hakkari', 'Sirnak']}]],
}
if __name__ == '__main__':
    P, EN = {}, {('PAK', 'K.P.'): 'Khyber Pakhtunkhwa', ('PAK', 'F.A.T.A.'): 'the former tribal areas', ('CMR', 'Extrême-Nord'): 'Far North (Cameroon)', ('TCD', 'Lac'): 'Lac (Chad)', ('NER', 'Diffa'): 'Diffa (Niger)', ('PER', 'Lima Province'): 'Lima Province', ('IDN', 'Papua'): 'Papua', ('BFA', 'Mou Houn'): 'Mouhoun', ('PAK', 'Baluchistan'): 'Balochistan'}
    for f in json.load(open(sys.argv[1], encoding='utf-8'))['features']: P.setdefault((f['properties']['adm0_a3'], f['properties']['name']), []).append(shape(f['geometry']).buffer(0)); EN.setdefault((f['properties']['adm0_a3'], f['properties']['name']), f['properties'].get('name_en') or f['properties']['name'])
    out = []
    for cid, groups in A.items():
        for kind, label, since, where in groups:
            miss = [(c, n) for c, l in where.items() for n in l if (c, n) not in P]
            if miss: sys.exit(f'{cid}: unknown {miss}')
            g = unary_union([x for c, l in where.items() for n in l for x in P[c, n]]).buffer(.004).simplify(.025); g = mapping(g)
            r = lambda c: [round(c[0], 2), round(c[1], 2)] if isinstance(c[0], (int, float)) else [r(x) for x in c]
            out.append({'type': 'Feature', 'properties': {'c': cid, 'k': kind, 'l': label, 'd': since, 'n': list(dict.fromkeys(EN[c, n] for c, l in where.items() for n in l))}, 'geometry': {'type': g['type'], 'coordinates': r(g['coordinates'])}})
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'affected.json')
    json.dump({'type': 'FeatureCollection', 'features': out}, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'areas', os.path.getsize(p) // 1024, 'kB')
