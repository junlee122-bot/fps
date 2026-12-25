// unreal/tools/export.mjs 가 만든 파일. 직접 고치지 않는다. 값의 주인은 src/core/surfaces.js, src/weapons/params.js, src/weapons/weapon.js 다
static const FSurface GSurfaces[] = {
	{ "HANJI", EPen::Free, 0.99, 0.02, 0.0, "paper_tear" },
	{ "WOOD_LATTICE", EPen::Light, 0.85, 0.35, 0.05, "wood_splinter_fine" },
	{ "WOOD_PLANK", EPen::Light, 0.7, 0.5, 0.08, "wood_splinter" },
	{ "WOOD_COLUMN", EPen::Medium, 0.59, 0.65, 0.1, "wood_gouge" },
	{ "EARTH_WALL", EPen::Heavy, 0.235, 0.8, 0.02, "dust_burst" },
	{ "ROOF_TILE", EPen::Light, 0.6, 0.55, 0.2, "ceramic_shatter" },
	{ "GRANITE", EPen::Block, 0.0, 1.0, 0.45, "stone_spark" },
	{ "DANCHEONG", EPen::Decal, 1.0, 0.0, 0.0, "paint_flake" },
	{ "LACQUER", EPen::Decal, 1.0, 0.0, 0.0, "lacquer_crater" },
	{ "FABRIC", EPen::Free, 0.98, 0.03, 0.0, "cloth_cut" },
	{ "THATCH", EPen::Light, 0.75, 0.25, 0.0, "straw_scatter" },
	{ "BRONZE", EPen::Block, 0.0, 1.0, 0.55, "metal_spark" },
	{ "WATER", EPen::Medium, 0.4, 0.6, 0.3, "water_plume" },
	{ "PACKED_DIRT", EPen::Block, 0.0, 1.0, 0.05, "dirt_puff" },
	{ "ROOF_SOIL", EPen::Light, 0.39, 0.5, 0.02, "soil_puff" },
};
static const FWeapon GWeapons[] = {
	{ "CARBINE", 5.6, 1800.0, 1, 0.08571428571428572, true, 30, 2.2, false, 0.25, 0.2, 1.4, 0.18, 0.55, 0.22, 6.5, 0.9, 0.28, 0.72 },
	{ "SHOTGUN", 0.425, 200.0, 9, 0.8571428571428571, false, 6, 0.62, true, 0.3, 0.22, 3.5, 2.6, 2.6, 0.8, 4.0, 2.4, 0.7, 0.7 },
	{ "DMR", 9.332, 3400.0, 1, 0.25, false, 15, 2.6, false, 0.35, 0.26, 2.2, 0.05, 1.7, 0.5, 4.5, 1.7, 0.5, 0.55 },
};
static const double GPenetrateRatio = 0.15;
