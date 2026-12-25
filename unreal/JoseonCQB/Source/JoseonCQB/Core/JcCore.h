// JcCore: 관통 규칙과 총기 상태. 언리얼을 쓰지 않는 순수 C++ 라서 엔진 없이 컴파일해 웹판과 값을 대조할 수 있다.
// 원본: src/core/surfaces.js, src/weapons/{params,ballistics,weapon}.js, src/physics/{bvh,raychain}.js
// 좌표는 웹판과 같다: m, x 동, y 위, z 남. 언리얼 좌표로 바꾸는 일은 부르는 쪽이 한다.
#pragma once
#include <cstdint>
#include <string>
#include <vector>

namespace jc
{
enum class EPen : uint8_t { Free, Light, Medium, Heavy, Block, Decal };

struct FSurface { const char* Id; EPen Pen; double EnergyRetain; double Density; double Ricochet; const char* Fx; };

struct FWeapon
{
	const char* Id; double K; double Energy; int Pellets;
	double FireIntervalS; bool bAuto; int Magazine; double ReloadS; bool bReloadPerShell;
	double AdsInS, AdsOutS, SpreadHipDeg, SpreadAdsDeg;
	double RecoilPitchDeg, RecoilYawDeg, RecoilRecoverPerS, CamKickPitch, CamKickYaw, AdsMoveMul;
};

int NumSurfaces();
const FSurface& Surface(int Index);
int FindSurface(const char* Id);           // 없으면 -1
const FWeapon* FindWeapon(const char* Id); // 없으면 nullptr
double PenetrateRatio();

struct FLayer
{
	int Surface = 0; double ThicknessCm = 0; double EntryT = 0; double ExitT = 0; int Object = -1;
	double Entry[3] = {}; double Normal[3] = {};
};

struct FPenResult { double Residual = 0; int StoppedAt = -1; }; // StoppedAt: 멈춘 층의 번호, 다 지나면 -1

/** 여러 겹 관통. computePenetration 과 같다. K 로 두께를 나누는 일까지 한다 (ballistics.js penetrate) */
FPenResult Penetrate(double Energy0, const FLayer* Layers, int Count, double K);

struct FHit { double T = 0; double P[3] = {}; double N[3] = {}; int Tri = -1; int Object = -1; int Surface = 0; };
struct FChain { std::vector<FLayer> Layers; bool bBlocked = false; double EndT = 0; };

/** 총알이 지나는 면 (ballistics.bin) */
class FWorld
{
public:
	enum : uint16_t { LayerStatic = 1, LayerDebrisOnly = 2, MaskBullet = 3 };
	bool Load(const uint8_t* Data, size_t Size, std::string& OutError);
	bool Raycast(double Ox, double Oy, double Oz, double Dx, double Dy, double Dz, double MaxDist, uint16_t Mask, FHit& Out, int SkipObject = -1) const;
	FChain Collect(double Ox, double Oy, double Oz, double Dx, double Dy, double Dz, double MaxDist = 120, uint16_t Mask = MaskBullet) const;
	int NumTris() const { return (int)Own.size(); }
	int NumNodes() const { return NodeCount; }
private:
	void Build();
	void Bounds(int Node, int Start, int Count);
	struct FObject { uint8_t Surface; uint8_t Decal; uint16_t Mask; };
	std::vector<FObject> Objects; std::vector<float> Pos, Nrm, NodeBox, Cent, Box; std::vector<uint32_t> Own, Index; std::vector<int32_t> Meta; int NodeCount = 0;
};

/** 총 한 자루의 상태 (weapon.js). 난수는 밖에서 넣는다 */
struct FWeaponState
{
	const FWeapon* W = nullptr; int Ammo = 0; double Cooldown = 0; bool bReloading = false; double ReloadRemainS = 0;
	double Ads = 0; double RecoilPitch = 0; double RecoilYaw = 0; bool bTriggerHeld = false;
	void Reset(const FWeapon* InWeapon);
	bool Update(double Dt, bool bTrigger, bool bAds, bool bReload); // 쏠 수 있으면 true
	void Commit(double Rand01);                                     // 한 발 나갔다
	double SpreadDeg() const; double MoveMul() const;
	double ReloadAlpha() const { return bReloading && W ? 1.0 - ReloadRemainS / W->ReloadS : -1.0; }
};
}
