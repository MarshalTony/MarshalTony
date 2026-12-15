# Uganda administrative units (district → county → sub-county → parish → village)

Source: the open dataset in the npm package **akwap** 1.0.5 by wizlif (https://github.com/wizlif/akwap), ISC licence:

> Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby
> granted, provided that the above copyright notice and this permission notice appear in all copies.

Converted (names in normal capitalisation, sorted, compact JSON, one file per district) by `scripts/geo-ug-convert.py`.
135 districts (incl. Kampala), 303 counties/municipalities, 2,120 sub-counties/divisions, 10,365 parishes/wards,
71,250 villages/cells. Reflects about the 2019–2020 map: districts created later (e.g. Terego) and the 2020 cities are
not separate entries — the form lets the office type a name that is not in the list.

File format: `districts.json` = [{id, name}]; `d/<id>.json` = {id, name, c: [[county, [[subCounty, [[parish, [[villageId, village], …]], …]], …]], …]}.
