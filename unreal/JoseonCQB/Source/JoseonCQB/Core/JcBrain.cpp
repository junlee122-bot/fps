#include "JcBrain.h"
#include <cstring>
#include <queue>

namespace jc
{
static const int Dirs[8][2] = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 }, { 1, 1 }, { 1, -1 }, { -1, 1 }, { -1, -1 } };

bool FNav::Load(const uint8_t* D, size_t Size, std::string& Err)
{
	uint32_t Num = 0; float C = 0, F = 0; if (Size < 16 || std::memcmp(D, "JCN1", 4)) { Err = "nav.bin 의 머리글이 다르다"; return false; }
	std::memcpy(&Num, D + 4, 4); std::memcpy(&C, D + 8, 4); std::memcpy(&F, D + 12, 4); if (Num == 0 || Num > 4096 || Size != 16 + (size_t)Num * Num * 4) { Err = "nav.bin 의 크기가 다르다"; return false; }
	N = (int)Num; Cell = std::round(C * 1e4) / 1e4; Half = std::round(F * 1e4) / 1e4; H.resize((size_t)N * N); std::memcpy(H.data(), D + 16, H.size() * 4); Wall.assign(H.size(), 0); Cells.clear();
	for (int K = 0; K < N * N; ++K) if (Ok(K)) { Cells.push_back(K); int W = 0; for (const auto& O : Dirs) if (!Ok(K + O[0] + O[1] * N)) ++W; Wall[K] = (uint8_t)W; }
	return !Cells.empty();
}
bool FNav::HeightAt(double X, double Z, double& Y) const { const int I = Col(X), J = Col(Z); if (I < 0 || J < 0 || I >= N || J >= N || !Ok(J * N + I)) return false; Y = H[J * N + I]; return true; }
int FNav::Nearest(double X, double Z, double Y) const
{
	const int I = Col(X), J = Col(Z); int Best = -1; double Bd = 1e9;
	for (int R = 0; R < 7; ++R) { for (int Dj = -R; Dj <= R; ++Dj) for (int Di = -R; Di <= R; ++Di) { if (std::max(std::abs(Di), std::abs(Dj)) != R) continue; const int A = I + Di, B = J + Dj; if (A < 0 || B < 0 || A >= N || B >= N || !Ok(B * N + A)) continue; const double Dy = H[B * N + A] - Y, V = Di * Di + Dj * Dj + Dy * Dy * 9; if (V < Bd) { Bd = V; Best = B * N + A; } } if (Best >= 0 && R > 0) break; }
	return Best;
}
bool FNav::Straight(const V3& A, const V3& B) const
{
	const double Dx = B.X - A.X, Dz = B.Z - A.Z; const int S = (int)std::ceil(std::hypot(Dx, Dz) / 0.2); double Y = A.Y;
	for (int I = 1; I <= S; ++I) { const int K = Col(A.Z + Dz * I / S) * N + Col(A.X + Dx * I / S); if (!Ok(K) || !Pass(Y, H[K]) || Wall[K] > 4) return false; Y = H[K]; } return true;
}
std::vector<V3> FNav::Path(const V3& A, const V3& B) const
{
	const int S = Nearest(A.X, A.Z, A.Y), G = Nearest(B.X, B.Z, B.Y); if (S < 0 || G < 0) return {}; if (S == G) return { Point(G) };
	const int Gi = G % N, Gj = G / N; auto Guess = [&](int K) { const double Dx = std::abs(K % N - Gi), Dz = std::abs(K / N - Gj); return std::max(Dx, Dz) + 0.414 * std::min(Dx, Dz); };
	std::vector<double> Cost(H.size(), 1e18); std::vector<int> From(H.size(), -1); using FItem = std::pair<double, int>; std::priority_queue<FItem, std::vector<FItem>, std::greater<FItem>> Heap; Cost[S] = 0; Heap.push({ Guess(S), S }); bool bFound = false;
	while (!Heap.empty())
	{
		const FItem Top = Heap.top(); Heap.pop(); const int K = Top.second; if (K == G) { bFound = true; break; } if (Top.first > Cost[K] + Guess(K) + 1e-9) continue; const int I = K % N, J = K / N;
		for (int D = 0; D < 8; ++D) { const int Di = Dirs[D][0], Dj = Dirs[D][1], M = (J + Dj) * N + I + Di; if (!Ok(M) || !Pass(H[K], H[M]) || (Di && Dj && !(Ok(J * N + I + Di) && Ok((J + Dj) * N + I)))) continue; const double V = Cost[K] + (D < 4 ? 1.0 : 1.41421356237) * (1 + Wall[M] * 0.12) + std::abs(H[M] - H[K]); if (V < Cost[M]) { Cost[M] = V; From[M] = K; Heap.push({ V + Guess(M), M }); } }
	}
	if (!bFound) return {}; std::vector<V3> Line, Out; for (int K = G; K >= 0; K = From[K]) Line.push_back(Point(K)); std::reverse(Line.begin(), Line.end());
	size_t I = 0; while (I + 1 < Line.size()) { size_t J = std::min(I + 40, Line.size() - 1); while (J > I + 1 && !Straight(Line[I], Line[J])) --J; Out.push_back(Line[J]); I = J; } return Out;
}

/* ---------------------------------------------------------------- 판단 */
void FBrain::Init(const FWorld* W, const FNav* Nv, const FBrainDef& D, std::vector<V3> Posts, uint32_t Seed) { World = W; Nav = Nv; Def = D; Post = std::move(Posts); Rng = Seed ? Seed : 1; }
double FBrain::Rnd() { Rng ^= Rng << 13; Rng ^= Rng >> 17; Rng ^= Rng << 5; return Rng / 4294967296.0; }
void FBrain::Reset(const V3& At, double InYaw)
{
	const FWeapon* W = Gun.W ? Gun.W : FindWeapon("CARBINE"); Gun.Reset(W); Pos = Was = At; Vel = Want = {}; Yaw = Scan = InYaw; Pitch = 0; Way.clear(); Mode = "roam"; WaitT = Time + Rnd() * 0.8; ModeT = HuntT = GoalT = Shift = Seen = Lost = Track = Crouch = Pain = Pause = PunchT = StuckT = Aimed = 0; Burst = 3; CanPunch = -1; KnownT = -99; bTarget = bKnown = false; bRun = true; bReload = bSprinting = false;
	React = Def.ReactMin + Rnd() * (Def.ReactMax - Def.ReactMin);
}
bool FBrain::Clear(const V3& A, const V3& B) const { const V3 D = B - A; const double L = D.Len(); if (L < 0.05) return true; FHit H; return !World->Raycast(A.X, A.Y, A.Z, D.X / L, D.Y / L, D.Z / L, L - 0.05, FWorld::LayerStatic, H); }
void FBrain::Note(const FFoe& F, double Fuzz) { Known = { F.Feet.X + (Rnd() - 0.5) * Fuzz * 2, F.Feet.Y, F.Feet.Z + (Rnd() - 0.5) * Fuzz * 2 }; KnownT = Time; bKnown = true; }
void FBrain::Go(const V3& To, bool bFast) { Way = Nav->Path(Pos, To); bRun = bFast; StuckT = 0; GoalT = Time; Was = Pos; }
void FBrain::Hurt(double Damage, const FFoe& By) { Pain = std::min(Pain + Damage, 80.0); Note(By, 0.6); Seen = std::max(Seen, 0.2); }
bool FBrain::Punch(const V3& E) const
{
	V3 D = Known + V3{ 0, 1.1, 0 } - E; const double L = D.Len(); if (L > 30 || L < 0.05) return false; D = D * (1 / L); const FChain C = World->Collect(E.X, E.Y, E.Z, D.X, D.Y, D.Z, L); const FPenResult R = Penetrate(Gun.W->Energy, C.Layers.data(), (int)C.Layers.size(), Gun.W->K); return R.StoppedAt < 0 && R.Residual / Gun.W->Energy > 0.3;
}
/** 위협에서 보이지 않는 가까운 칸 */
bool FBrain::Shelter(V3& Out)
{
	const V3 E = Known + V3{ 0, 1.45, 0 }; double Bv = 1e9; for (int I = 0; I < 26; ++I) { const double A = Rnd() * Pi * 2, R = 1.5 + Rnd() * 9, X = Pos.X + std::sin(A) * R, Z = Pos.Z + std::cos(A) * R; double Y = 0; if (!Nav->HeightAt(X, Z, Y) || Clear(E, { X, Y + 0.95, Z })) continue; const double V = R + std::max(0.0, 5 - std::hypot(X - Known.X, Z - Known.Z)) * 3; if (V < Bv) { Bv = V; Out = { X, Y, Z }; } }
	return Bv < 1e9;
}

void FBrain::Think(const FFoe& Foe, const V3& Eye)
{
	Pain = std::max(0.0, Pain - 6); bool bSee = false;
	if (Foe.bAlive) { const double Dx = Foe.Feet.X - Eye.X, Dz = Foe.Feet.Z - Eye.Z, D = std::hypot(Dx, Dz), Off = std::abs(Wrap(std::atan2(-Dx, -Dz) - Yaw)); if (D <= 48 && (Off <= 62 * Deg || D < 3 || bTarget)) bSee = Clear(Eye, Foe.Chest()) || Clear(Eye, Foe.Eye()); }
	if (bSee) { if (!bTarget) { bTarget = true; Seen = bKnown && Time - KnownT < 2 ? 0.12 : 0; Track = 0; } Note(Foe, 0); Lost = 0; } else if (bTarget) { Lost += 0.125; if (Lost > 0.35) { bTarget = false; PunchT = Time + 1.1; } }
	const bool bLow = Gun.Ammo <= 0, bIdle = Way.empty(); const double D = bKnown ? std::hypot(Known.X - Pos.X, Known.Z - Pos.Z) : 99, Age = Time - KnownT; auto Is = [&](const char* M) { return std::strcmp(Mode, M) == 0; };
	bReload = bLow || (!bTarget && Gun.Ammo < Gun.W->Magazine * 0.45 && (!bKnown || Age > 1.5));
	if ((bLow || Gun.bReloading || Pain > 38) && bKnown && Age < 4 && !Is("cover")) { V3 C; const bool bFound = Shelter(C); Mode = "cover"; ModeT = Time; Pain = 0; if (bFound) { Go(C, true); return; } }
	if (Is("cover")) { if (bIdle) Crouch = 1; if (Time - ModeT < 2.4 || Gun.bReloading) return; Mode = "roam"; Crouch = 0; }
	if (bTarget)
	{
		Mode = "fight"; if (Time < Shift) return; Shift = Time + 0.9 + Rnd() * 1.5; if (Rnd() < 0.3) { Way.clear(); Crouch = D > 9 ? 1 : 0; return; }
		Crouch = 0; const double Side = (Rnd() < 0.5 ? -1 : 1) * (1.2 + Rnd() * 1.8), F = (Rnd() - 0.4) * 2, X = Pos.X + std::cos(Yaw) * Side - std::sin(Yaw) * F, Z = Pos.Z - std::sin(Yaw) * Side - std::cos(Yaw) * F; double Y = 0; if (Nav->HeightAt(X, Z, Y)) Go({ X, Y, Z }, false); return;
	}
	if (bKnown && Age < 9)
	{
		if (Is("fight")) { Mode = "hunt"; HuntT = Time + 0.6 + Rnd() * 1.6; } Crouch = 0; if (Time > HuntT && (bIdle || Time - GoalT > 2.5)) Go(Known, D > 14); if (D < 2) bKnown = false; return;
	}
	if (!Is("roam")) { Mode = "roam"; Way.clear(); WaitT = Time + 0.5; }
	if (!Way.empty() || Time < WaitT || Post.empty()) return; Crouch = 0; Go(Post[(size_t)(Rnd() * Post.size()) % Post.size()], Rnd() < 0.35); WaitT = Time + Way.size() * 0.9 + 1 + Rnd() * 2; Scan = Rnd() * Pi * 2;
}

bool FBrain::Tick(double Dt, const FFoe& Foe, const V3& Eye)
{
	Time += Dt; ThinkT -= Dt; if (ThinkT <= 0) { ThinkT = 0.125; Think(Foe, Eye); }
	while (!Way.empty() && std::hypot(Way[0].X - Pos.X, Way[0].Z - Pos.Z) < 0.28) Way.erase(Way.begin());
	const bool bMoving = !Way.empty(), bSharp = bKnown && Time - KnownT < 1.2; bSprinting = bMoving && bRun && !bTarget && !bSharp; const double Speed = Crouch > 0 ? (bMoving ? Def.CrouchSpeed : 0) : bSprinting ? Def.Sprint : bTarget ? Def.Walk * 0.72 : Def.Walk;
	Want = {}; if (bMoving) { const V3 D{ Way[0].X - Pos.X, 0, Way[0].Z - Pos.Z }; Want = D.Unit() * Speed; }
	if (Foe.bAlive) { const V3 D{ Pos.X - Foe.Feet.X, 0, Pos.Z - Foe.Feet.Z }; const double L = D.Len(); if (L < 0.95 && L > 1e-3) Want = Want + D * ((0.95 - L) * 3 / L); }
	if (bMoving) { StuckT += Dt; if (StuckT > 0.8) { if (std::hypot(Pos.X - Was.X, Pos.Z - Was.Z) < 0.25) { Way.clear(); WaitT = Shift = 0; } StuckT = 0; Was = Pos; } }

	const double Pace = std::hypot(Vel.X, Vel.Z); double Ty = Yaw, Tp = 0, Sharp = 5, Hold = 0; Seen += bTarget ? Dt : 0;
	if (bTarget)
	{
		const V3 D = Foe.Mid() - Eye; const double L = std::hypot(D.X, D.Z); Track += Dt; Hold = 1; Sharp = 9; const double Shake = (Def.AimFirst * std::exp(-Track / Def.AimSettle) + Def.AimRest + std::hypot(Foe.Vel.X, Foe.Vel.Z) * 0.12 + Pace * 0.1) * Deg;
		Ty = std::atan2(-D.X, -D.Z) + Shake * (std::sin(Time * 2.3) + 0.6 * std::sin(Time * 5.1)) * 0.7; Tp = std::atan2(D.Y, L) + Shake * (std::sin(Time * 1.9) + 0.6 * std::sin(Time * 4.3)) * 0.45; Dist = L;
	}
	else if (bKnown && Time - KnownT < 5) { Ty = std::atan2(-(Known.X - Eye.X), -(Known.Z - Eye.Z)); Tp = std::atan2(Known.Y + 1.1 - Eye.Y, std::hypot(Known.X - Eye.X, Known.Z - Eye.Z)); Hold = 1; Sharp = 7; }
	else if (bMoving && Pace > 0.5) { Ty = std::atan2(-Vel.X, -Vel.Z); Sharp = 6; } else Ty = Scan + std::sin(Time * 0.45) * 0.8;
	const double K = 1 - std::exp(-Sharp * Dt); Yaw = Wrap(Yaw + Clamp(Wrap(Ty - Yaw) * K, -7 * Dt, 7 * Dt)); Pitch += (Tp - Pitch) * K; Aimed = Hold > 0 || (!bSprinting && bKnown) ? 1 : bSprinting ? 0 : 0.55;

	bool bPull = false; if (Pause > 0) Pause -= Dt; const bool bThrough = !bTarget && bKnown && Time < PunchT; if (!bThrough) CanPunch = -1; else if (CanPunch < 0) CanPunch = Punch(Eye) ? 1 : 0;
	if ((bTarget && Seen > React + Dist * 0.012) || (bThrough && CanPunch == 1)) { const double Off = std::hypot(Wrap(Ty - Yaw), Tp - Pitch); if (Off < 2.4 * Deg && Pause <= 0 && !Gun.bReloading && Gun.Ammo > 0) bPull = Gun.W->bAuto || !Gun.bTriggerHeld; }
	if (!Gun.Update(Dt, bPull, Hold > 0 && !bSprinting, bReload)) return false;
	Gun.Commit(Rnd()); if (--Burst <= 0) { const double Far = Clamp(Dist / 25, 0, 1); Burst = (int)std::lround(3 + Rnd() * 5 - Far * 2); Pause = 0.28 + Rnd() * 0.45 + Far * 0.3; }
	Pitch += Gun.W->RecoilPitchDeg * 0.35 * Deg; Yaw += (Rnd() - 0.5) * Gun.W->RecoilYawDeg * Deg; return true;
}

FBodyInput FBrain::Body() const { FBodyInput B; B.Pos = Pos; B.Yaw = Yaw + Pi; B.Pitch = Pitch; B.Vx = Vel.X; B.Vz = Vel.Z; B.Crouch = Crouch; B.Ready = Aimed; B.bSprint = bSprinting; B.Reload = Gun.ReloadAlpha(); return B; }
}
