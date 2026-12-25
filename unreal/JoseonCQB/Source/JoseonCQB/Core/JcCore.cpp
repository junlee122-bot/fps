#include "JcCore.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

namespace jc
{
#include "JcTables.inl"

static const double Inf = std::numeric_limits<double>::infinity();
static const float InfF = std::numeric_limits<float>::infinity();

int NumSurfaces() { return (int)(sizeof(GSurfaces) / sizeof(GSurfaces[0])); }
const FSurface& Surface(int Index) { return GSurfaces[Index]; }
int FindSurface(const char* Id) { for (int I = 0; I < NumSurfaces(); ++I) { if (!std::strcmp(GSurfaces[I].Id, Id)) return I; } return -1; }
const FWeapon* FindWeapon(const char* Id) { for (const FWeapon& W : GWeapons) { if (!std::strcmp(W.Id, Id)) return &W; } return nullptr; }
double PenetrateRatio() { return GPenetrateRatio; }

FPenResult Penetrate(double Energy0, const FLayer* Layers, int Count, double K)
{
	double Energy = Energy0;
	for (int I = 0; I < Count; ++I)
	{
		const FSurface& S = GSurfaces[Layers[I].Surface];
		if (S.Pen == EPen::Decal) continue;               // 칠은 관통 계산에서 뺀다
		if (S.Pen == EPen::Block) return { 0.0, I };
		const double Effective = (Layers[I].ThicknessCm / K) * (1.0 + S.Density);
		Energy *= std::pow(S.EnergyRetain, Effective);
		if (Energy < Energy0 * 0.02) return { 0.0, I };   // 실효 정지
	}
	return { Energy, -1 };
}

/* ---------------------------------------------------------------- 삼각형 나무 */
static const int Bins = 12, LeafSize = 6;
static const double TravCost = 1.0, TriCost = 1.35;

static double Area(double X0, double Y0, double Z0, double X1, double Y1, double Z1)
{
	const double X = X1 - X0, Y = Y1 - Y0, Z = Z1 - Z0; if (X < 0 || Y < 0 || Z < 0) return 0; return 2 * (X * Y + Y * Z + Z * X);
}

bool FWorld::Load(const uint8_t* Data, size_t Size, std::string& OutError)
{
	uint32_t NO = 0, NT = 0;
	if (Size < 12 || std::memcmp(Data, "JCB1", 4)) { OutError = "ballistics.bin 의 머리글이 다르다"; return false; }
	std::memcpy(&NO, Data + 4, 4); std::memcpy(&NT, Data + 8, 4);
	const size_t Want = 12 + (size_t)NO * 4 + (size_t)NT * 40;
	if (Size != Want || NT == 0) { OutError = "ballistics.bin 의 크기가 다르다"; return false; }
	Objects.resize(NO); for (uint32_t I = 0; I < NO; ++I) { const uint8_t* B = Data + 12 + I * 4; Objects[I].Surface = B[0]; Objects[I].Decal = B[1]; std::memcpy(&Objects[I].Mask, B + 2, 2); if (B[0] >= NumSurfaces()) { OutError = "모르는 재질 번호"; return false; } }
	const uint8_t* T = Data + 12 + (size_t)NO * 4; Pos.resize((size_t)NT * 9); std::memcpy(Pos.data(), T, (size_t)NT * 36); Own.resize(NT); std::memcpy(Own.data(), T + (size_t)NT * 36, (size_t)NT * 4);
	for (uint32_t O : Own) { if (O >= NO) { OutError = "모르는 물체 번호"; return false; } }
	Build(); return true;
}

void FWorld::Bounds(int Node, int Start, int Count)
{
	float Lo[3] = { InfF, InfF, InfF }, Hi[3] = { -InfF, -InfF, -InfF };
	for (int I = Start; I < Start + Count; ++I) { const float* B = &Box[(size_t)Index[I] * 6]; for (int A = 0; A < 3; ++A) { Lo[A] = std::min(Lo[A], B[A]); Hi[A] = std::max(Hi[A], B[A + 3]); } }
	for (int A = 0; A < 3; ++A) { NodeBox[(size_t)Node * 6 + A] = (float)((double)Lo[A] - 1e-5); NodeBox[(size_t)Node * 6 + 3 + A] = (float)((double)Hi[A] + 1e-5); }
}

void FWorld::Build()
{
	const int N = (int)Own.size(); Nrm.resize((size_t)N * 3); Cent.resize((size_t)N * 3); Box.resize((size_t)N * 6); Index.resize(N); NodeBox.assign((2 * (size_t)N + 8) * 6, 0); Meta.assign((2 * (size_t)N + 8) * 2, 0);
	for (int I = 0; I < N; ++I)
	{
		const float* P = &Pos[(size_t)I * 9]; double E1[3], E2[3]; for (int A = 0; A < 3; ++A) { E1[A] = (double)P[3 + A] - P[A]; E2[A] = (double)P[6 + A] - P[A]; }
		double X = E1[1] * E2[2] - E1[2] * E2[1], Y = E1[2] * E2[0] - E1[0] * E2[2], Z = E1[0] * E2[1] - E1[1] * E2[0]; const double L = std::sqrt(X * X + Y * Y + Z * Z);
		if (L > 1e-9) { X /= L; Y /= L; Z /= L; } else { X = 0; Y = 1; Z = 0; }
		Nrm[(size_t)I * 3] = (float)X; Nrm[(size_t)I * 3 + 1] = (float)Y; Nrm[(size_t)I * 3 + 2] = (float)Z;
		for (int A = 0; A < 3; ++A) { const float Lo = std::min(P[A], std::min(P[3 + A], P[6 + A])), Hi = std::max(P[A], std::max(P[3 + A], P[6 + A])); Box[(size_t)I * 6 + A] = Lo; Box[(size_t)I * 6 + 3 + A] = Hi; Cent[(size_t)I * 3 + A] = (float)(((double)Lo + Hi) * 0.5); }
		Index[I] = (uint32_t)I;
	}
	NodeCount = 1; Meta[0] = 0; Meta[1] = N; Bounds(0, 0, N);
	struct FJob { int Node, Start, Count, Depth; }; std::vector<FJob> Stack; Stack.push_back({ 0, 0, N, 0 });
	while (!Stack.empty())
	{
		const FJob J = Stack.back(); Stack.pop_back(); if (J.Count <= LeafSize || J.Depth > 60) continue;
		double Lo[3] = { Inf, Inf, Inf }, Hi[3] = { -Inf, -Inf, -Inf };
		for (int I = J.Start; I < J.Start + J.Count; ++I) for (int A = 0; A < 3; ++A) { const double C = Cent[(size_t)Index[I] * 3 + A]; Lo[A] = std::min(Lo[A], C); Hi[A] = std::max(Hi[A], C); }
		int Axis = 0; double Extent = Hi[0] - Lo[0]; for (int A = 1; A < 3; ++A) { if (Hi[A] - Lo[A] > Extent) { Axis = A; Extent = Hi[A] - Lo[A]; } }
		if (Extent < 1e-7) continue;
		const double CMin = Lo[Axis], Scale = Bins / Extent; int BC[Bins] = {}; float BB[Bins][6]; for (auto& B : BB) { B[0] = B[1] = B[2] = InfF; B[3] = B[4] = B[5] = -InfF; }
		for (int I = J.Start; I < J.Start + J.Count; ++I)
		{
			const uint32_t T = Index[I]; int B = (int)((Cent[(size_t)T * 3 + Axis] - CMin) * Scale); B = std::max(0, std::min(Bins - 1, B)); ++BC[B];
			for (int A = 0; A < 3; ++A) { BB[B][A] = std::min(BB[B][A], Box[(size_t)T * 6 + A]); BB[B][A + 3] = std::max(BB[B][A + 3], Box[(size_t)T * 6 + 3 + A]); }
		}
		float LA[Bins] = {}; int LC[Bins] = {}; double X[6] = { Inf, Inf, Inf, -Inf, -Inf, -Inf }; int Acc = 0;
		auto Grow = [&](int B) { if (BC[B] > 0) for (int A = 0; A < 3; ++A) { X[A] = std::min(X[A], (double)BB[B][A]); X[A + 3] = std::max(X[A + 3], (double)BB[B][A + 3]); } };
		for (int B = 0; B < Bins - 1; ++B) { Grow(B); Acc += BC[B]; LC[B] = Acc; LA[B] = Acc > 0 ? (float)Area(X[0], X[1], X[2], X[3], X[4], X[5]) : 0.f; }
		for (int A = 0; A < 3; ++A) { X[A] = Inf; X[A + 3] = -Inf; }
		const float* NB = &NodeBox[(size_t)J.Node * 6]; const double Parent = Area(NB[0], NB[1], NB[2], NB[3], NB[4], NB[5]), Inv = Parent > 0 ? 1 / Parent : 0; double Best = TriCost * J.Count; int Split = -1, RAcc = 0;
		for (int B = Bins - 1; B > 0; --B)
		{
			Grow(B); RAcc += BC[B]; const int L = LC[B - 1]; if (L == 0 || RAcc == 0) continue;
			const double Cost = TravCost + TriCost * Inv * ((double)LA[B - 1] * L + Area(X[0], X[1], X[2], X[3], X[4], X[5]) * RAcc); if (Cost < Best) { Best = Cost; Split = B; }
		}
		if (Split < 0) continue;
		const double At = CMin + Extent * ((double)Split / Bins); int I = J.Start, K = J.Start + J.Count - 1;
		while (I <= K) { const uint32_t T = Index[I]; if (Cent[(size_t)T * 3 + Axis] < At) ++I; else { Index[I] = Index[K]; Index[K] = T; --K; } }
		const int Left = I - J.Start; if (Left == 0 || Left == J.Count) continue;
		const int L = NodeCount; NodeCount += 2; Meta[(size_t)J.Node * 2] = L; Meta[(size_t)J.Node * 2 + 1] = 0; Meta[(size_t)L * 2] = J.Start; Meta[(size_t)L * 2 + 1] = Left; Meta[(size_t)(L + 1) * 2] = I; Meta[(size_t)(L + 1) * 2 + 1] = J.Count - Left;
		Bounds(L, J.Start, Left); Bounds(L + 1, I, J.Count - Left); Stack.push_back({ L, J.Start, Left, J.Depth + 1 }); Stack.push_back({ L + 1, I, J.Count - Left, J.Depth + 1 });
	}
}

static double RayBox(const double O[3], const double I[3], const float* B, double TMax)
{
	double Lo = -Inf, Hi = Inf; for (int A = 0; A < 3; ++A) { const double T0 = (B[A] - O[A]) * I[A], T1 = (B[A + 3] - O[A]) * I[A]; Lo = std::max(Lo, std::min(T0, T1)); Hi = std::min(Hi, std::max(T0, T1)); }
	if (Hi < 0 || Lo > Hi || Lo > TMax) return Inf; return Lo < 0 ? 0 : Lo;
}

static double RayTri(const double O[3], const double D[3], const float* P)
{
	double E1[3], E2[3], S[3]; for (int A = 0; A < 3; ++A) { E1[A] = (double)P[3 + A] - P[A]; E2[A] = (double)P[6 + A] - P[A]; S[A] = O[A] - P[A]; }
	const double Px = D[1] * E2[2] - D[2] * E2[1], Py = D[2] * E2[0] - D[0] * E2[2], Pz = D[0] * E2[1] - D[1] * E2[0], Det = E1[0] * Px + E1[1] * Py + E1[2] * Pz; if (Det > -1e-12 && Det < 1e-12) return -1;
	const double Inv = 1 / Det, U = (S[0] * Px + S[1] * Py + S[2] * Pz) * Inv; if (U < -1e-6 || U > 1.000001) return -1;
	const double Qx = S[1] * E1[2] - S[2] * E1[1], Qy = S[2] * E1[0] - S[0] * E1[2], Qz = S[0] * E1[1] - S[1] * E1[0], V = (D[0] * Qx + D[1] * Qy + D[2] * Qz) * Inv; if (V < -1e-6 || U + V > 1.000001) return -1;
	return (E2[0] * Qx + E2[1] * Qy + E2[2] * Qz) * Inv;
}

bool FWorld::Raycast(double Ox, double Oy, double Oz, double Dx, double Dy, double Dz, double MaxDist, uint16_t Mask, FHit& Out, int SkipObject) const
{
	if (NodeCount == 0) return false;
	const double O[3] = { Ox, Oy, Oz }, D[3] = { Dx, Dy, Dz }, I[3] = { 1 / (Dx != 0 ? Dx : 1e-30), 1 / (Dy != 0 ? Dy : 1e-30), 1 / (Dz != 0 ? Dz : 1e-30) };
	double Best = MaxDist; int Tri = -1; if (RayBox(O, I, &NodeBox[0], Best) == Inf) return false;
	int Stack[160]; float StackT[160]; int Sp = 0; Stack[Sp] = 0; StackT[Sp++] = 0;
	while (Sp > 0)
	{
		--Sp; if (StackT[Sp] >= Best) continue; int Node = Stack[Sp];
		for (;;)
		{
			const int Count = Meta[(size_t)Node * 2 + 1], First = Meta[(size_t)Node * 2];
			if (Count > 0)
			{
				for (int K = First; K < First + Count; ++K) { const uint32_t T = Index[K]; const int Ob = (int)Own[T]; if (!(Objects[Ob].Mask & Mask) || (SkipObject >= 0 && Ob == SkipObject)) continue; const double H = RayTri(O, D, &Pos[(size_t)T * 9]); if (H >= 0 && H < Best) { Best = H; Tri = (int)T; } }
				break;
			}
			const double TL = RayBox(O, I, &NodeBox[(size_t)First * 6], Best), TR = RayBox(O, I, &NodeBox[(size_t)(First + 1) * 6], Best);
			if (TL == Inf && TR == Inf) break;
			if (TL <= TR) { if (TR != Inf) { Stack[Sp] = First + 1; StackT[Sp++] = (float)TR; } Node = First; }
			else { if (TL != Inf) { Stack[Sp] = First; StackT[Sp++] = (float)TL; } Node = First + 1; }
		}
	}
	if (Tri < 0) return false;
	Out.T = Best; Out.Tri = Tri; Out.Object = (int)Own[Tri]; Out.Surface = Objects[Out.Object].Surface; double Dot = 0;
	for (int A = 0; A < 3; ++A) { Out.P[A] = O[A] + D[A] * Best; Out.N[A] = Nrm[(size_t)Tri * 3 + A]; Dot += Out.N[A] * D[A]; }
	if (Dot > 0) for (double& C : Out.N) C = -C; // 면의 방향은 늘 들어오는 쪽
	return true;
}

/* 총알이 지나는 층: 물체마다 만난 횟수의 홀짝으로 들고 남을 가린다 (raychain.js) */
FChain FWorld::Collect(double Ox, double Oy, double Oz, double Dx, double Dy, double Dz, double MaxDist, uint16_t Mask) const
{
	struct FOpen { int Surface; int Depth; FLayer L; }; FChain C; C.EndT = MaxDist; std::vector<int> In; std::vector<FOpen> Open; double T0 = 0;
	auto Close = [&](FOpen& O, double T) { O.L.ExitT = T; O.L.ThicknessCm = (T - O.L.EntryT) * 100; C.Layers.push_back(O.L); };
	auto Cross = [&](const FHit& H, double T) -> bool
	{
		const int S = H.Surface; FLayer L; L.Surface = S; L.EntryT = L.ExitT = T; L.Object = H.Object; for (int A = 0; A < 3; ++A) { L.Entry[A] = H.P[A]; L.Normal[A] = H.N[A]; }
		auto Was = std::find(In.begin(), In.end(), H.Object);
		if (Was != In.end()) { In.erase(Was); for (size_t I = 0; I < Open.size(); ++I) if (Open[I].Surface == S) { if (--Open[I].Depth == 0) { Close(Open[I], T); Open.erase(Open.begin() + I); } break; } return false; }
		if (GSurfaces[S].Pen == EPen::Block) { for (FOpen& O : Open) Close(O, T); Open.clear(); C.Layers.push_back(L); C.bBlocked = true; C.EndT = T; return true; }
		In.push_back(H.Object); const uint8_t Decal = Objects[H.Object].Decal; if (Decal != 255) { FLayer Skin = L; Skin.Surface = Decal; C.Layers.push_back(Skin); }
		for (FOpen& O : Open) if (O.Surface == S) { ++O.Depth; return false; }
		Open.push_back({ S, 1, L }); return false;
	};
	for (int N = 0; N < 96 && T0 < MaxDist; ++N)
	{
		const double X = Ox + Dx * T0, Y = Oy + Dy * T0, Z = Oz + Dz * T0; FHit H, H2; if (!Raycast(X, Y, Z, Dx, Dy, Dz, MaxDist - T0, Mask, H)) break;
		const double T = T0 + H.T; if (Cross(H, T)) break; double Advance = T;
		// 꼭 겹친 두 면(기와 밑면과 흙 윗면)은 같이 센다
		if (Raycast(X, Y, Z, Dx, Dy, Dz, std::min(MaxDist - T0, H.T + 2e-4), Mask, H2, H.Object) && H2.T <= H.T + 2e-4) { const double T2 = T0 + H2.T; if (Cross(H2, T2)) break; Advance = std::max(Advance, T2); }
		T0 = Advance + 1e-4;
	}
	for (FOpen& O : Open) Close(O, std::min(T0, MaxDist));
	std::stable_sort(C.Layers.begin(), C.Layers.end(), [](const FLayer& A, const FLayer& B) { return A.EntryT < B.EntryT; });
	return C;
}

/* ---------------------------------------------------------------- 총기 상태 */
static const double Rad = 3.14159265358979323846 / 180.0;
void FWeaponState::Reset(const FWeapon* In) { *this = FWeaponState(); W = In; Ammo = W ? W->Magazine : 0; }
double FWeaponState::SpreadDeg() const { return W->SpreadHipDeg + (W->SpreadAdsDeg - W->SpreadHipDeg) * Ads; }
double FWeaponState::MoveMul() const { return 1 + (W->AdsMoveMul - 1) * Ads; }

bool FWeaponState::Update(double Dt, bool bTrigger, bool bAds, bool bReload)
{
	Ads = std::min(1.0, std::max(0.0, Ads + (bAds ? Dt / W->AdsInS : -Dt / W->AdsOutS)));
	const double Rec = std::exp(-W->RecoilRecoverPerS * Dt); RecoilPitch *= Rec; RecoilYaw *= Rec;
	if (Cooldown > 0) Cooldown = std::max(0.0, Cooldown - Dt);
	if (bReloading)
	{
		ReloadRemainS -= Dt;
		if (ReloadRemainS <= 0)
		{
			if (W->bReloadPerShell) { ++Ammo; if (Ammo < W->Magazine && !bTrigger) ReloadRemainS += W->ReloadS; else bReloading = false; }
			else { Ammo = W->Magazine; bReloading = false; }
		}
	}
	else if (bReload && Ammo < W->Magazine) { bReloading = true; ReloadRemainS = W->ReloadS; }
	const bool bEdge = bTrigger && !bTriggerHeld; bTriggerHeld = bTrigger; const bool bWants = W->bAuto ? bTrigger : bEdge;
	return bWants && Cooldown <= 0 && !bReloading && Ammo > 0;
}

void FWeaponState::Commit(double Rand01) { --Ammo; Cooldown = W->FireIntervalS; RecoilPitch += W->RecoilPitchDeg * Rad; RecoilYaw += (Rand01 * 2 - 1) * W->RecoilYawDeg * Rad; }
}
