// check.mjs 가 컴파일해 부른다
//   coretest rays <ballistics.bin> <rays.bin> | body <enemy_pose.bin> <frames.bin> | nav <nav.bin> <pairs.bin> | brain <ballistics.bin> <nav.bin> <posts.bin>
#include "JcBrain.h"
#include <cstdio>
#include <cstring>
#include <fstream>
#include <iterator>
static std::vector<uint8_t> Slurp(const char* P) { std::ifstream F(P, std::ios::binary); return { std::istreambuf_iterator<char>(F), {} }; }
template <class T> static T Open(const char* P) { T X; std::string E; const auto B = Slurp(P); if (!X.Load(B.data(), B.size(), E)) { std::fprintf(stderr, "%s\n", E.c_str()); std::exit(1); } return X; }
struct FRows { std::vector<uint8_t> B; const double* D; size_t N; explicit FRows(const char* P) : B(Slurp(P)), D(reinterpret_cast<const double*>(B.data())), N(B.size() / 8) {} };

static void Rays(char** V)
{
	const auto W = Open<jc::FWorld>(V[2]); std::printf("%d %d\n", W.NumTris(), W.NumNodes()); const FRows R(V[3]); const double* D = R.D; const char* Ids[] = { "CARBINE", "SHOTGUN", "DMR" };
	for (size_t I = 0; I < R.N / 6; ++I, D += 6)
	{
		const jc::FChain C = W.Collect(D[0], D[1], D[2], D[3], D[4], D[5]); std::printf("%zu %d", C.Layers.size(), C.bBlocked ? 1 : 0); for (const auto& L : C.Layers) std::printf(" %d %.12g", L.Surface, L.ThicknessCm);
		for (const char* Id : Ids) { const jc::FWeapon* G = jc::FindWeapon(Id); const auto P = jc::Penetrate(G->Energy, C.Layers.data(), (int)C.Layers.size(), G->K); std::printf(" %.12g %d", P.Residual, P.StoppedAt); } std::printf("\n");
	}
	for (const char* Id : Ids) { jc::FWeaponState S; S.Reset(jc::FindWeapon(Id)); for (int F = 0; F < 2400; ++F) { const double T = F / 60.0; if (S.Update(1.0 / 60, std::fmod(T, 5) < 3, std::fmod(T, 7) < 3.5, F % 600 == 599)) S.Commit(0.5); std::printf("%d %.17g %.17g %d\n", S.Ammo, S.Ads, S.RecoilPitch, S.bReloading ? 1 : 0); } }
}
static void Body(char** V)
{
	const auto R = Open<jc::FRig>(V[2]); for (const auto& N : R.Names) std::printf("%s ", N.c_str()); std::printf("\n"); jc::FBody B; B.Init(&R, jc::FBodyDef()); const FRows F(V[3]); std::vector<jc::FCapsule> Cs;
	for (size_t I = 0; I < F.N / 12; ++I)
	{
		const double* D = F.D + I * 12; jc::FBodyInput In; In.Pos = { D[0], D[1], D[2] }; In.Yaw = D[3]; In.Pitch = D[4]; In.Vx = D[5]; In.Vz = D[6]; In.Crouch = D[7]; In.Ready = D[8]; In.Reload = D[9]; In.bSprint = D[10] > 0;
		if (D[11] == 1) B.Recoil(); if (D[11] == 2) B.Jolt(); if (D[11] == 3) B.Die(1.1, true); B.Pose(In, 1.0 / 60); if (I % 10) continue;
		for (const auto& X : B.World) std::printf("%.9g %.9g %.9g ", X.P.X, X.P.Y, X.P.Z); B.Capsules(Cs); for (const auto& C : Cs) std::printf("%.9g %.9g %.9g %.9g %.9g %.9g %.9g ", C.P.X, C.P.Y, C.P.Z, C.Q.X, C.Q.Y, C.Q.Z, C.R); const jc::V3 M = B.GunP + B.GunQ * jc::V3{ 0.1, 0.2, -0.5 }; std::printf("%.9g %.9g %.9g\n", M.X, M.Y, M.Z);
	}
}
static void Nav(char** V)
{
	const auto N = Open<jc::FNav>(V[2]); std::printf("%zu\n", N.Cells.size()); const FRows F(V[3]); for (size_t I = 0; I < F.N / 6; ++I) { const double* D = F.D + I * 6; double L = 0; jc::V3 P = { D[0], D[1], D[2] }; const auto W = N.Path(P, { D[3], D[4], D[5] }); const int S = N.Nearest(D[0], D[2], D[1]); if (S >= 0) P = N.Point(S); for (const auto& Q : W) { L += std::hypot(Q.X - P.X, Q.Z - P.Z); P = Q; } std::printf("%zu %.9g\n", W.size(), L); }
}
/** 적 하나를 90초 돌린다: 앞 60초는 상대가 없고, 뒤 30초는 적이 있는 곳에서 가까운 자리에 상대가 서 있다 */
static void Brain(char** V)
{
	const auto W = Open<jc::FWorld>(V[2]); const auto N = Open<jc::FNav>(V[3]); const FRows F(V[4]); std::vector<jc::V3> Post; for (size_t I = 0; I < F.N / 3; ++I) Post.push_back({ F.D[I * 3], F.D[I * 3 + 1], F.D[I * 3 + 2] });
	for (uint32_t Seed = 1; Seed <= 6; ++Seed)
	{
		jc::FBrain B; B.Init(&W, &N, jc::FBrainDef(), Post, Seed * 977); B.Reset(Post[Seed % Post.size()], 0); jc::FFoe Foe; double Walked = 0, Off = 0, FirstSee = -1, FirstShot = -1; int Shots = 0, Reloads = 0; bool bWas = false;
		for (int I = 0; I < 90 * 60; ++I)
		{
			if (I == 60 * 60) { double Bd = 1e9; for (int K : N.Cells) { const jc::V3 P = N.Point(K), D = P - B.Pos; const double L = std::abs(std::hypot(D.X, D.Z) - 9); jc::FHit H; const jc::V3 E = B.Pos + jc::V3{ 0, 1.7, 0 }, T = P + jc::V3{ 0, 1.36, 0 } - E; const double TL = T.Len(); if (L < Bd && std::abs(D.Y) < 0.3 && !W.Raycast(E.X, E.Y, E.Z, T.X / TL, T.Y / TL, T.Z / TL, TL - 0.05, 1, H)) { Bd = L; Foe.Feet = P; } } Foe.bAlive = true; }
			const double Dt = 1.0 / 60; if (B.Tick(Dt, Foe, B.Pos + jc::V3{ 0, 1.75, 0 })) { ++Shots; if (FirstShot < 0) FirstShot = I * Dt; } if (B.Sees() && FirstSee < 0) FirstSee = I * Dt; if (B.Gun.bReloading && !bWas) ++Reloads; bWas = B.Gun.bReloading;
			const double K = 1 - std::exp(-11 * Dt); B.Vel = B.Vel + (B.Want - B.Vel) * K; jc::V3 P = B.Pos + B.Vel * Dt; double Y = 0; if (N.HeightAt(P.X, P.Z, Y)) { P.Y = Y; Walked += std::hypot(P.X - B.Pos.X, P.Z - B.Pos.Z); B.Pos = P; } else { B.Vel = {}; ++Off; }
		}
		std::printf("%.1f %.0f %.2f %.2f %d %d\n", Walked, Off, FirstSee, FirstShot, Shots, Reloads);
	}
}
int main(int, char** V) { if (!std::strcmp(V[1], "rays")) Rays(V); else if (!std::strcmp(V[1], "body")) Body(V); else if (!std::strcmp(V[1], "nav")) Nav(V); else Brain(V); }
