# Rodinný dom Grinava – 3D prezentácia

Interaktívna 3D prezentácia prízemného rodinného domu: exteriér, pôdorys, prechádzka miestnosťami, varianty okien A/B a záhrada.

Je to statická stránka: three.js z CDN, bez build krokov. Model pochádza z ArchiCADu 29, textúry a HDRI z Poly Haven (CC0). Zeleň a nábytok sú procedurálne.

Záhrada a zariadenie interiéru sú návrh na úrovni štúdie, nie projektová dokumentácia.

## Panorámy 360°
Fotorealistické panorámy interiéru (obývačka, kuchyňa s jedálňou, terasa) sú vyrenderované v Unreal Engine (path tracing) ako 6 záberov kocky a zošité do formátu equirect (`C:\ArchViz`, `python -m archviz ue_render … --pano`). Do webu ich prenesie `python tools/pano_export.py` (`assets/pano/`, `data/panos.json`; verzia 4096 px pre mobily). Na webe sú len vyrenderované obrázky, nie 3D modely ani textúry Megascans (licencia Fab).
