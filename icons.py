from pathlib import Path
icons='search chart-candlestick activity newspaper arrow-up-right arrow-down-right chevron-down chevron-right star settings-2 expand shrink refresh-cw circle-help x radio clock-3 minus plus rotate-ccw layers-2 chart-no-axes-combined history flask-conical info arrow-right trend-up trending-up trending-down eye eye-off panel-right arrows-up-from-line radar calendar-days zap pause play focus check triangle-alert external-link bookmark sliders-horizontal'.split()
out='<svg xmlns="http://www.w3.org/2000/svg">'
for icon in icons:
 p=Path('work/node_modules/lucide-static/icons/'+icon+'.svg')
 if not p.is_file():continue
 out+='<symbol id="'+icon+'" viewBox="0 0 24 24">'+p.read_text().split('stroke-linejoin="round"')[1].split('>',1)[1].split('</svg>')[0]+'</symbol>'
Path('outputs/Vector/public/vendor/icons.svg').write_text(out+'</svg>')
