#include "JcBody.h"
#include <cstring>
#include <limits>

namespace jc
{
static const V3 Up{ 0, 1, 0 };
/** -z 를 Dir 로, y 를 위로 */
static Q4 Facing(const V3& Dir, double Roll = 0) { const V3 Z = (Dir * -1).Unit(), X = Up.Cross(Z).Unit(), Y = Z.Cross(X); const Q4 Q = Q4::Basis(X, Y, Z); return Roll != 0 ? Q * Q4::Axis({ 0, 0, 1 }, Roll) : Q; }
static bool Ends(const std::string& S, const char* T) { const size_t N = std::strlen(T); return S.size() >= N && S.compare(S.size() - N, N, T) == 0; }

bool FRig::Load(const uint8_t* D, size_t Size, std::string& Err)
{
	uint32_t NB = 0, NC = 0; float F = 0; if (Size < 16 || std::memcmp(D, "JCP1", 4)) { Err = "enemy_pose.bin 의 머리글이 다르다"; return false; }
	std::memcpy(&NB, D + 4, 4); std::memcpy(&NC, D + 8, 4); std::memcpy(&F, D + 12, 4); Fps = F; size_t At = 16; if (NB == 0 || NB > 512 || NC == 0 || NC > 64) { Err = "enemy_pose.bin 의 개수가 이상하다"; return false; }
	Names.clear(); Parent.clear(); Bind.clear(); Clips.clear();
	for (uint32_t I = 0; I < NB; ++I)
	{
		if (At + 64 > Size) { Err = "enemy_pose.bin 이 잘렸다"; return false; }
		char N[33] = {}; std::memcpy(N, D + At, 32); int32_t P = 0; std::memcpy(&P, D + At + 32, 4); float V[7]; std::memcpy(V, D + At + 36, 28); At += 64;
		if (P >= (int32_t)I) { Err = "뼈 차례가 다르다"; return false; }
		Names.push_back(N); Parent.push_back(P); Bind.push_back({ { V[0], V[1], V[2] }, { V[3], V[4], V[5], V[6] } });
	}
	for (uint32_t I = 0; I < NC; ++I)
	{
		if (At + 24 > Size) { Err = "enemy_pose.bin 이 잘렸다"; return false; }
		FClip K; char N[13] = {}; std::memcpy(N, D + At, 12); uint32_t Fr = 0; float L = 0, S = 0; std::memcpy(&Fr, D + At + 12, 4); std::memcpy(&L, D + At + 16, 4); std::memcpy(&S, D + At + 20, 4); At += 24; const size_t Count = (size_t)Fr * NB * 7;
		if (Fr < 2 || At + Count * 4 > Size) { Err = "enemy_pose.bin 이 잘렸다"; return false; }
		K.Name = N; K.Frames = (int)Fr; K.Length = L; K.Speed = S; K.Data.resize(Count); std::memcpy(K.Data.data(), D + At, Count * 4); At += Count * 4; Clips.push_back(std::move(K));
	}
	return true;
}
int FRig::Find(const char* B) const { for (size_t I = 0; I < Names.size(); ++I) { if (Names[I] == B) return (int)I; } return -1; }
const FRig::FClip* FRig::Clip(const char* N) const { for (const FClip& K : Clips) { if (K.Name == N) return &K; } return nullptr; }
FRig::FXf FRig::Sample(const FClip& K, int Bone, double Time) const
{
	const double F = Clamp(Time * Fps, 0, K.Frames - 1); const int A = std::min((int)F, K.Frames - 1), B = std::min(A + 1, K.Frames - 1); const double T = F - A; const size_t N = Names.size();
	const float* PA = &K.Data[(A * N + Bone) * 7]; const float* PB = &K.Data[(B * N + Bone) * 7]; const V3 VA{ PA[0], PA[1], PA[2] }, VB{ PB[0], PB[1], PB[2] }; const Q4 QA{ PA[3], PA[4], PA[5], PA[6] }, QB{ PB[3], PB[4], PB[5], PB[6] };
	return { VA.Lerp(VB, T), QA.Slerp(QB, T) };
}

enum { CWalk, CRun, CStand, CKneel, CAim, CJolt, CBack, CFront };
void FBody::Init(const FRig* InRig, const FBodyDef& InDef)
{
	Rig = InRig; Def = InDef; const char* Use[8] = { "walk", "run", "stance", "kneel", "stance", "hit", "fallback", "fallfront" }; for (int I = 0; I < 8; ++I) C[I] = Rig->Clip(Use[I]);
	const size_t N = Rig->Names.size(); Local.resize(N); World.resize(N); Part.assign(N, 1);
	for (size_t I = 0; I < N; ++I) for (const char* T : { "Hips", "UpLeg", "Leg", "Foot", "ToeBase", "Toe_End" }) if (Ends(Rig->Names[I], T)) Part[I] = 0; // 0 아랫몸, 1 윗몸
	auto B = [&](const std::string& S) { return Rig->Find(S.c_str()); }; Hips = B("Hips"); Spine[0] = B("Spine"); Spine[1] = B("Spine1"); Spine[2] = B("Spine2"); Neck = B("Neck"); Head = B("Head"); HeadTop = B("HeadTop_End");
	for (int S = 0; S < 2; ++S) { const std::string P = S ? "Left" : "Right"; Arm[S][0] = B(P + "Arm"); Arm[S][1] = B(P + "ForeArm"); Arm[S][2] = B(P + "Hand"); Leg[S][0] = B(P + "UpLeg"); Leg[S][1] = B(P + "Leg"); Leg[S][2] = B(P + "Foot"); }
	// 손목이 총에 대해 놓이는 각도: 겨누는 동작의 첫 순간, 오른손에서 왼손으로 이은 선을 총 방향으로 보고 잰다
	RootP = {}; RootQ = {}; FWeights W; W.Stand = W.Aim = 1; Mix(W, 0, 0, 0, 0); const Q4 G = Facing(World[Arm[1][2]].P - World[Arm[0][2]].P).Inv(); RelR = G * World[Arm[0][2]].Q; RelL = G * World[Arm[1][2]].Q;
	ArmLen = (World[Arm[1][0]].P - World[Arm[1][1]].P).Len() + (World[Arm[1][1]].P - World[Arm[1][2]].P).Len(); Palm = ArmLen * 0.17;
}

void FBody::Solve(int From) { for (size_t I = (size_t)From; I < Local.size(); ++I) { const int P = Rig->Parent[I]; const V3 PP = P < 0 ? RootP : World[P].P; const Q4 PQ = P < 0 ? RootQ : World[P].Q; World[I] = { PP + PQ * Local[I].P, (PQ * Local[I].Q).Unit() }; } }
/** 세계 기준 회전 R 을 뼈에 먹이고 아래 뼈까지 갱신한다 */
void FBody::Turn(int B, const Q4& R) { const int P = Rig->Parent[B]; const Q4 PQ = P < 0 ? RootQ : World[P].Q; Local[B].Q = (PQ.Inv() * R * PQ * Local[B].Q).Unit(); Solve(B); }

void FBody::Mix(const FWeights& W, double Loop, double LegPhase, double JoltTime, double FallTime)
{
	const double Ws[8] = { W.Walk, W.Run, W.Stand, W.Kneel, W.Aim, W.Jolt, W.Back, W.Front }; double Ts[8] = {};
	for (int I = 0; I < 8; ++I) Ts[I] = I == CWalk || I == CRun ? LegPhase * C[I]->Length : I == CJolt ? JoltTime : I >= CBack ? FallTime : std::fmod(Loop, C[I]->Length);
	for (size_t B = 0; B < Local.size(); ++B)
	{
		double Sum = 0; FRig::FXf X; for (int I = 0; I < 8; ++I)
		{
			const bool bLow = I <= CKneel, bUp = I == CAim || I == CJolt; if (Ws[I] <= 0 || (bLow && Part[B]) || (bUp && !Part[B])) continue; const FRig::FXf S = Rig->Sample(*C[I], (int)B, Ts[I]); Sum += Ws[I];
			if (Sum == Ws[I]) X = S; else { const double T = Ws[I] / Sum; X.P = X.P.Lerp(S.P, T); X.Q = X.Q.Slerp(S.Q, T); }
		}
		if (Sum > 0) Local[B] = X;
	}
	Solve();
}

/** 두 마디 IK: 위(어깨·팔꿈치)를 돌려 끝뼈를 Target 에 놓는다 */
void FBody::Reach(int U, int L, int E, const V3& Target, V3 Pole)
{
	const V3 A = World[U].P, B = World[L].P, D = World[E].P; const double L1 = (A - B).Len(), L2 = (B - D).Len(); V3 To = Target - A; const double Dist = Clamp(To.Len(), std::abs(L1 - L2) + 1e-3, (L1 + L2) * 0.999); To = To.Unit();
	V3 Side = Pole - To * Pole.Dot(To); if (Side.Dot(Side) < 1e-6) return; Side = Side.Unit(); const double X = (L1 * L1 - L2 * L2 + Dist * Dist) / (2 * Dist), H = std::sqrt(std::max(L1 * L1 - X * X, 0.0)); const V3 Elbow = A + To * X + Side * H, HandP = A + To * Dist;
	Turn(U, Q4::Between((B - A).Unit(), (Elbow - A).Unit())); const V3 B2 = World[L].P, D2 = World[E].P; Turn(L, Q4::Between((D2 - B2).Unit(), (HandP - B2).Unit()));
}
void FBody::Hand(bool bLeft, V3 At, const V3& Pole)
{
	const Q4 W = (GunQ * (bLeft ? RelL : RelR)).Unit(); const int S = bLeft ? 1 : 0; Reach(Arm[S][0], Arm[S][1], Arm[S][2], At - (W * Up) * Palm, Pole);
	const int H = Arm[S][2]; Local[H].Q = (World[Rig->Parent[H]].Q.Inv() * W).Unit(); Solve(H);
}

void FBody::Pose(const FBodyInput& In, double Dt)
{
	Now = In.Pos; if (bFall) { Falling(Dt); return; }
	const double Speed = std::hypot(In.Vx, In.Vz), H = Def.Height; Idle += Dt; Kick *= std::exp(-14 * Dt); if (JoltT >= 0 && (JoltT += Dt) > 0.42) JoltT = -1;
	Move = Damp(Move, Smooth(Speed, 0.15, 0.7), 12, Dt); RunMix = Damp(RunMix, Smooth(Speed, 1.3, 2.3), 9, Dt); Crouch = Damp(Crouch, In.Crouch, 9, Dt); Ready = Damp(Ready, In.Ready, In.Ready > Ready ? 11 : 6, Dt);
	double Want = 0, Dir = 1; if (Speed > 0.3) { Want = Wrap(std::atan2(In.Vx, In.Vz) - In.Yaw); if (std::abs(Want) > 100 * Deg) { Want = Wrap(Want + Pi); Dir = -1; } Want = Clamp(Want, -75 * Deg, 75 * Deg); }
	LegYaw = Damp(LegYaw, Want, 10, Dt); const double Pace = C[CWalk]->Speed * (1 - RunMix) + C[CRun]->Speed * RunMix, Len = C[CWalk]->Length * (1 - RunMix) + C[CRun]->Length * RunMix; Phase = std::fmod(Phase + Dir * Dt * Clamp(Speed / Pace, 0, 3.2) / Len + 1, 1.0);
	const double M = Move * (1 - Crouch * 0.35), Still = 1 - M, J = JoltT < 0 ? 0 : 0.55 * std::sin(std::min(JoltT / 0.42, 1.0) * Pi); RootP = In.Pos; RootQ = Q4::Axis(Up, In.Yaw + LegYaw);
	FWeights W; W.Stand = Still * (1 - Crouch); W.Kneel = Still * Crouch; W.Walk = M * (1 - RunMix); W.Run = M * RunMix; W.Aim = 1 - J; W.Jolt = J; Mix(W, Idle, Phase, 0.18 + std::max(JoltT, 0.0), 0);
	if (M > 0.02 && Crouch > 0.02) { Local[Hips].P.Y -= Crouch * M * H * 0.1; Solve(); }

	// 등뼈를 나눠 돌려 두 손을 이은 선을 겨누는 쪽으로
	const double Low = 1 - Ready, Py = In.Pitch - Low * (In.bSprint ? 24 : 34) * Deg + Kick * 2.2 * Deg, Yy = In.Yaw + Low * (In.bSprint ? 38 : 26) * Deg; Aim = { std::sin(Yy) * std::cos(Py), std::sin(Py), std::cos(Yy) * std::cos(Py) };
	const V3 Line = World[Arm[1][2]].P - World[Arm[0][2]].P; const double Yaw = Clamp(Wrap(In.Yaw + Low * 12 * Deg - std::atan2(Line.X, Line.Z)), -95 * Deg, 95 * Deg); for (int B : Spine) Turn(B, Q4::Axis(Up, Yaw / 3));
	const double Lean = Clamp(In.Pitch, -0.9, 0.9) * 0.6 - (In.bSprint ? 0.16 : 0.05) * Move; const V3 Right{ -std::cos(In.Yaw), 0, std::sin(In.Yaw) }; for (int B : Spine) Turn(B, Q4::Axis(Right, Lean / 3));

	// 총: 개머리판을 오른 어깨에
	GunQ = Facing(Aim); V3 Base = World[Neck].P.Lerp(World[Arm[0][0]].P, 0.62); const V3 F = V3{ Aim.X, 0, Aim.Z }.Unit(); Base.Y -= H * (0.022 + 0.05 * Low); Base = Base + F * (H * (0.045 + 0.05 * Low)) + Aim * (-0.035 * Kick);
	const double Size = Def.GunScale; GunP = Base - GunQ * (Def.Butt * Size); double Mag = 0; if (In.Reload >= 0) { Mag = std::sin(Clamp(In.Reload, 0, 1) * Pi); GunQ = (Q4::Axis(Right, 16 * Deg * Mag) * GunQ).Unit(); GunP.Y -= 0.03 * Mag; }
	auto At = [&](const V3& K) { return GunP + GunQ * (K * Size); }; Hand(false, At(Def.Grip), Right + Up * -0.9);
	V3 Fore = At(Def.Fore); const V3 Ls = World[Arm[1][0]].P, Grip = At(Def.Grip); for (int I = 0; I < 6 && (Fore - Ls).Len() > ArmLen + Palm * 0.6; ++I) Fore = Fore.Lerp(Grip, 0.14); // 짧은 팔은 총열 덮개 안쪽을 쥔다
	if (Mag > 0) Fore = Fore.Lerp(At(Def.Mag), Clamp(Mag * 1.4, 0, 1)); Hand(true, Fore, Right * -0.45 + Up * -1);
	if (Low > 0.02) Turn(Neck, Q4::Axis(Right, 30 * Deg * Low)); // 총을 내리면 고개를 든다
	Muzzle = At(Def.Muzzle); Eye = World[Head].P;
}

void FBody::Die(double Yaw, bool bBack) { bFall = true; bFallBack = bBack; bGunDown = false; FallT = 0; FallYaw = Yaw; GunQ0 = GunQ; V3 D = GunQ * V3{ 0, 0, -1 }; D.Y = 0; D = D.Unit(); GunQ1 = Facing(D, Pi / 2 * 0.96); GunV = { -D.X * 0.4, 0.6, -D.Z * 0.4 }; }
void FBody::Revive(const FBodyInput& In) { bFall = false; JoltT = -1; Kick = Phase = LegYaw = 0; Ready = In.Ready; Crouch = In.Crouch; Move = RunMix = 0; }
void FBody::Falling(double Dt)
{
	FallT += Dt; const double T0 = C[bFallBack ? CBack : CFront]->Length, A = Smooth(FallT, 0, 0.16), T = std::min(0.42 + FallT * 1.3, T0 - 0.01); FWeights W; W.Stand = W.Aim = 1 - A; (bFallBack ? W.Back : W.Front) = A;
	RootP = Now; RootQ = Q4::Axis(Up, FallYaw); Mix(W, Idle, 0, 0, T); if (bGunDown) return;
	GunV.Y -= 9.8 * Dt; GunP = GunP + GunV * Dt; const double K = Clamp(FallT / 0.55, 0, 1); GunQ = GunQ0.Slerp(GunQ1, K * K); if (GunP.Y <= Now.Y + 0.05) { GunP.Y = Now.Y + 0.05; GunQ = GunQ1; bGunDown = true; }
}

void FBody::Capsules(std::vector<FCapsule>& Out) const
{
	Out.clear(); const double H = Def.Height; auto Seg = [&](int A, int B, double R, EZone Z) { if (A >= 0 && B >= 0) Out.push_back({ World[A].P, World[B].P, R * H, Z }); };
	FCapsule Hd; Hd.P = World[Head].P; Hd.R = 0.062 * H; Hd.Zone = EZone::Head; Hd.Q = HeadTop >= 0 ? World[HeadTop].P : Hd.P; if (HeadTop < 0 || (Hd.P - Hd.Q).Len() > H * 0.11) Hd.Q = Hd.P + World[Head].Q * V3{ 0, H * 0.07, 0 }; Hd.P = Hd.P.Lerp(Hd.Q, 0.3); Out.push_back(Hd);
	Seg(Spine[1], Neck, 0.098, EZone::Torso); Seg(Hips, Spine[1], 0.092, EZone::Torso);
	for (int S = 1; S >= 0; --S) { Seg(Arm[S][0], Arm[S][1], 0.032, EZone::Limb); Seg(Arm[S][1], Arm[S][2], 0.028, EZone::Limb); Seg(Leg[S][0], Leg[S][1], 0.05, EZone::Limb); Seg(Leg[S][1], Leg[S][2], 0.036, EZone::Limb); }
}

bool RayCapsule(const V3& O, const V3& D, const FCapsule& S, double& T0, double& T1)
{
	T0 = std::numeric_limits<double>::infinity(); T1 = -T0; const V3 B = S.Q - S.P; const double L2 = B.Dot(B);
	auto Ball = [&](const V3& C) { const V3 M = O - C; const double K = M.Dot(D), H = K * K - (M.Dot(M) - S.R * S.R); if (H < 0) return; const double Q = std::sqrt(H); T0 = std::min(T0, -K - Q); T1 = std::max(T1, -K + Q); };
	Ball(S.P); if (L2 > 1e-8)
	{
		Ball(S.Q); const V3 M = O - S.P; const double Bd = B.Dot(D), Bm = B.Dot(M), A = L2 - Bd * Bd;
		if (A > 1e-9) { const double K = L2 * M.Dot(D) - Bm * Bd, E = L2 * (M.Dot(M) - S.R * S.R) - Bm * Bm, H = K * K - A * E; if (H >= 0) for (const double T : { (-K - std::sqrt(H)) / A, (-K + std::sqrt(H)) / A }) { const double Y = Bm + T * Bd; if (Y > 0 && Y < L2) { T0 = std::min(T0, T); T1 = std::max(T1, T); } } }
	}
	return T1 > T0 && T0 > 0;
}
}
