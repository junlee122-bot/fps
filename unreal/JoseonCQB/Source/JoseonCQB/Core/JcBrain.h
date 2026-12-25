// JcBrain: 길 찾기(src/look/nav.js)와 혼자 싸우는 적의 판단(src/look/skirmish.js 의 think, act 를 상대가 한 명인 경우로 옮긴 것)
#pragma once
#include "JcBody.h"
#include "JcCore.h"

namespace jc
{
class FNav
{
public:
	bool Load(const uint8_t* Data, size_t Size, std::string& OutError);
	int Nearest(double X, double Z, double Y) const;
	V3 Point(int K) const { return { Mid(K % N), H[K], Mid(K / N) }; }
	bool HeightAt(double X, double Z, double& OutY) const;
	bool Straight(const V3& A, const V3& B) const;
	std::vector<V3> Path(const V3& A, const V3& B) const; // 비어 있으면 길이 없다
	std::vector<int> Cells;
private:
	double Mid(int I) const { return (I + 0.5) * Cell - Half; }
	int Col(double V) const { return (int)std::floor((V + Half) / Cell); }
	bool Ok(int K) const { return K >= 0 && K < (int)H.size() && H[K] > -900; }
	static bool Pass(double A, double B) { return B - A <= 0.4 && A - B <= 1.1; }
	int N = 0; double Cell = 0.4, Half = 46; std::vector<float> H; std::vector<uint8_t> Wall;
};

struct FFoe { V3 Feet; double Height = 1.78; V3 Vel; bool bAlive = false; V3 Eye() const { return { Feet.X, Feet.Y + Height - 0.14, Feet.Z }; } V3 Chest() const { return { Feet.X, Feet.Y + Height - 0.42, Feet.Z }; } V3 Mid() const { return { Feet.X, Feet.Y + (Height * 0.52 + Height - 0.42) / 2 + 0.06, Feet.Z }; } };
struct FBrainDef { double Walk = 3.2, Sprint = 4.8, CrouchSpeed = 1.7, AimFirst = 3.4, AimSettle = 0.8, AimRest = 0.5, ReactMin = 0.3, ReactMax = 0.62; };

class FBrain
{
public:
	void Init(const FWorld* W, const FNav* Nv, const FBrainDef& D, std::vector<V3> Posts, uint32_t Seed);
	void Reset(const V3& At, double InYaw);
	/** Dt 만큼 생각하고 겨눈다. Pos, Vel 은 부르는 쪽이 먼저 적는다. 쏠 때 true. 나아갈 속도는 Want 에 나온다 */
	bool Tick(double Dt, const FFoe& Foe, const V3& Eye);
	void Hurt(double Damage, const FFoe& By);
	FBodyInput Body() const;
	V3 Pos, Vel, Want; double Yaw = 0, Pitch = 0; FWeaponState Gun; bool bSprinting = false; const char* Mode = "roam"; bool Sees() const { return bTarget; }
private:
	double Rnd(); bool Clear(const V3& A, const V3& B) const; void Note(const FFoe& F, double Fuzz); void Go(const V3& To, bool bFast); void Think(const FFoe& Foe, const V3& Eye); bool Punch(const V3& Eye) const; bool Shelter(V3& Out);
	const FWorld* World = nullptr; const FNav* Nav = nullptr; FBrainDef Def; std::vector<V3> Post, Way; uint32_t Rng = 1; double Time = 0, ThinkT = 0, ModeT = 0, WaitT = 0, HuntT = 0, GoalT = 0, Shift = 0, Seen = 0, Lost = 0, Track = 0, React = 0.4, Crouch = 0, Pain = 0, Pause = 0, PunchT = 0, StuckT = 0, Scan = 0, Aimed = 0, Dist = 10, KnownT = -99; int Burst = 3, CanPunch = -1; V3 Known, Was; bool bTarget = false, bKnown = false, bRun = true, bReload = false;
};
}
