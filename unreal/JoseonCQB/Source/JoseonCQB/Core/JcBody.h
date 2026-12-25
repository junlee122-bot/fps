// JcBody: 움직이는 인물의 몸 (src/look/body.js 를 옮긴 것). 동작 섞기, 겨누기, 두 손을 총에 붙이기, 맞는 자리.
// 좌표는 웹판 그대로다. 언리얼 쪽은 뼈마다 나온 세계 자리를 메시에 옮기기만 한다.
#pragma once
#include "JcMath.h"
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

namespace jc
{
/** enemy_pose.bin: 뼈대와 동작. 모든 인물이 하나를 같이 쓴다 */
class FRig
{
public:
	struct FXf { V3 P; Q4 Q; };
	struct FClip { std::string Name; int Frames = 0; double Length = 0, Speed = 0; std::vector<float> Data; };
	bool Load(const uint8_t* Data, size_t Size, std::string& OutError);
	int Find(const char* Bone) const;
	const FClip* Clip(const char* Name) const;
	FXf Sample(const FClip& C, int Bone, double Time) const;
	std::vector<std::string> Names; std::vector<int> Parent; std::vector<FXf> Bind; std::vector<FClip> Clips; double Fps = 30;
};

struct FBodyDef
{
	double Height = 2.05, GunScale = 1.16;
	V3 Grip{ 0, -0.055, 0.07 }, Fore{ 0, 0.018, -0.17 }, Mag{ 0, -0.1, -0.065 }, Muzzle{ 0, 0.045, -0.5 }, Butt{ 0, 0, 0.36 };
};

struct FBodyInput { V3 Pos; double Yaw = 0, Pitch = 0, Vx = 0, Vz = 0, Crouch = 0, Ready = 1, Reload = -1; bool bSprint = false; }; // Yaw 0 = +z 를 본다
enum class EZone : uint8_t { Head, Torso, Limb };
struct FCapsule { V3 P, Q; double R = 0; EZone Zone = EZone::Torso; };

class FBody
{
public:
	void Init(const FRig* InRig, const FBodyDef& InDef);
	void Pose(const FBodyInput& In, double Dt);
	void Recoil() { Kick = std::min(Kick + 1, 1.6); }
	void Jolt() { JoltT = 0; }
	void Die(double Yaw, bool bBack);
	void Revive(const FBodyInput& In);
	bool Fallen() const { return bFall; }
	void Capsules(std::vector<FCapsule>& Out) const;
	std::vector<FRig::FXf> World; // 뼈마다 세계 자리
	V3 GunP, Muzzle, Aim, Eye; Q4 GunQ; FBodyDef Def;
private:
	struct FWeights { double Walk = 0, Run = 0, Stand = 0, Kneel = 0, Aim = 0, Jolt = 0, Back = 0, Front = 0; };
	void Mix(const FWeights& W, double Loop, double LegPhase, double JoltTime, double FallTime);
	void Solve(int From = 0);
	void Turn(int Bone, const Q4& R);
	void Reach(int Up, int Low, int End, const V3& Target, V3 Pole);
	void Hand(bool bLeft, V3 At, const V3& Pole);
	void Falling(double Dt);
	const FRig* Rig = nullptr; const FRig::FClip* C[8] = {}; std::vector<FRig::FXf> Local; std::vector<uint8_t> Part; V3 RootP; Q4 RootQ, RelR, RelL;
	int Hips = -1, Spine[3] = {}, Neck = -1, Head = -1, HeadTop = -1, Arm[2][3] = {}, Leg[2][3] = {}; double ArmLen = 0, Palm = 0;
	double Phase = 0, Idle = 0, LegYaw = 0, Ready = 1, Crouch = 0, Move = 0, RunMix = 0, Kick = 0, JoltT = -1; V3 Now;
	bool bFall = false, bFallBack = true, bGunDown = false; double FallT = 0, FallYaw = 0; V3 GunV; Q4 GunQ0, GunQ1;
};
/** 광선이 캡슐에 들고 나는 거리. 빗나가면 false */
bool RayCapsule(const V3& O, const V3& D, const FCapsule& S, double& T0, double& T1);
}
