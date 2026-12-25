#include "JcFx.h"
#include "JoseonCQB.h"
#include "JcWorld.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/DecalComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/StaticMesh.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

/** 표면마다 무엇이 튀는가. 차례는 JcTables.inl 의 표면 차례와 같다. Hole, Sound: 0 나무 1 돌 2 흙 3 쇠·천 */
struct FJcLook { FLinearColor Chunk, Dust; int32 Count; float Puff; int32 Hole, Sound; bool bSpark; };
static const FJcLook GLooks[] = {
	{ { 0.80f, 0.76f, 0.66f }, { 0.8f, 0.77f, 0.7f }, 4, 6, 3, 3, false },    // HANJI
	{ { 0.34f, 0.21f, 0.11f }, { 0.45f, 0.36f, 0.27f }, 8, 12, 0, 0, false }, // WOOD_LATTICE
	{ { 0.34f, 0.21f, 0.11f }, { 0.45f, 0.36f, 0.27f }, 11, 16, 0, 0, false },// WOOD_PLANK
	{ { 0.38f, 0.23f, 0.12f }, { 0.45f, 0.36f, 0.27f }, 12, 16, 0, 0, false },// WOOD_COLUMN
	{ { 0.42f, 0.30f, 0.19f }, { 0.50f, 0.40f, 0.29f }, 16, 34, 2, 2, false },// EARTH_WALL
	{ { 0.08f, 0.09f, 0.10f }, { 0.30f, 0.30f, 0.30f }, 12, 18, 1, 1, false },// ROOF_TILE
	{ { 0.42f, 0.40f, 0.37f }, { 0.55f, 0.53f, 0.50f }, 9, 20, 1, 1, true },  // GRANITE
	{ { 0.06f, 0.26f, 0.22f }, { 0.35f, 0.40f, 0.36f }, 4, 6, 3, 0, false },  // DANCHEONG
	{ { 0.03f, 0.02f, 0.02f }, { 0.30f, 0.25f, 0.22f }, 4, 6, 3, 0, false },  // LACQUER
	{ { 0.55f, 0.50f, 0.42f }, { 0.55f, 0.50f, 0.43f }, 3, 10, 3, 3, false }, // FABRIC
	{ { 0.46f, 0.34f, 0.15f }, { 0.52f, 0.43f, 0.27f }, 12, 20, 2, 3, false },// THATCH
	{ { 0.9f, 0.55f, 0.2f }, { 0.4f, 0.4f, 0.4f }, 8, 8, 1, 4, true },        // BRONZE
	{ { 0.5f, 0.55f, 0.6f }, { 0.6f, 0.65f, 0.7f }, 10, 18, 3, 3, false },    // WATER
	{ { 0.30f, 0.23f, 0.16f }, { 0.46f, 0.38f, 0.29f }, 12, 30, 2, 2, false },// PACKED_DIRT
	{ { 0.32f, 0.23f, 0.15f }, { 0.46f, 0.37f, 0.28f }, 12, 24, 2, 2, false },// ROOF_SOIL
};
static constexpr int32 NumChunks = 420, NumShells = 48, NumPuffs = 96, NumLines = 12, NumLights = 4;
static float R1(float Lo, float Hi) { return FMath::FRandRange(Lo, Hi); }

AJcFx::AJcFx() { PrimaryActorTick.bCanEverTick = true; Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root")); SetRootComponent(Root); }

UInstancedStaticMeshComponent* AJcFx::Make(const TCHAR* Name, const TCHAR* Mesh, const TCHAR* Mat, int32 Count, int32 Floats)
{
	UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this, Name); C->SetupAttachment(Root); C->SetMobility(EComponentMobility::Movable); C->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, Mesh)); if (UMaterialInterface* M = LoadObject<UMaterialInterface>(nullptr, Mat)) C->SetMaterial(0, M);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetNumCustomDataFloats(Floats); C->bDisableCollision = true; C->SetCanEverAffectNavigation(false); C->RegisterComponent(); TArray<FTransform> T; T.Init(FTransform(FQuat::Identity, FVector(0, 0, -10000), FVector(0.0001)), Count); C->AddInstances(T, false); return C;
}

void AJcFx::BeginPlay()
{
	Super::BeginPlay(); const TCHAR* Cube = TEXT("/Engine/BasicShapes/Cube.Cube");
	ChunkMesh = Make(TEXT("Chunks"), Cube, TEXT("/Game/Village/Materials/M_Debris.M_Debris"), NumChunks, 4); ShellMesh = Make(TEXT("Shells"), TEXT("/Engine/BasicShapes/Cylinder.Cylinder"), TEXT("/Game/Village/Materials/MI_GUN_BRASS_World.MI_GUN_BRASS_World"), NumShells, 0);
	PuffMesh = Make(TEXT("Puffs"), TEXT("/Engine/BasicShapes/Plane.Plane"), TEXT("/Game/Village/Materials/M_Dust.M_Dust"), NumPuffs, 5); LineMesh = Make(TEXT("Lines"), Cube, TEXT("/Game/Village/Materials/M_Tracer.M_Tracer"), NumLines, 0); PuffMesh->SetCastShadow(false); LineMesh->SetCastShadow(false); ChunkMesh->SetCastShadow(false);
	Chunks.SetNum(NumChunks); Shells.SetNum(NumShells); Puffs.SetNum(NumPuffs); Lines.SetNum(NumLines); Glow.Init(0, NumLights);
	for (int32 I = 0; I < NumLights; ++I) { UPointLightComponent* L = NewObject<UPointLightComponent>(this); L->SetupAttachment(Root); L->SetMobility(EComponentMobility::Movable); L->SetIntensityUnits(ELightUnits::Candelas); L->SetIntensity(0); L->SetAttenuationRadius(1400); L->SetLightColor(FLinearColor(1.f, 0.62f, 0.28f)); L->SetCastShadows(true); L->RegisterComponent(); L->SetVisibility(false); Lights.Add(L); }
	for (const TCHAR* H : { TEXT("Wood"), TEXT("Stone"), TEXT("Earth"), TEXT("Soft") }) Holes.Add(LoadObject<UMaterialInterface>(nullptr, *FString::Printf(TEXT("/Game/Village/Materials/MI_Hole_%s.MI_Hole_%s"), H, H)));
	for (const TCHAR* S : { TEXT("hit_wood"), TEXT("hit_stone"), TEXT("hit_soft"), TEXT("hit_soft"), TEXT("hit_metal") }) Sounds.Add(LoadObject<USoundBase>(nullptr, *FString::Printf(TEXT("/Game/Village/Audio/%s.%s"), S, S)));
}

USoundAttenuation* AJcFx::Falloff(float Radius)
{
	const int32 K = FMath::RoundToInt(Radius); if (TObjectPtr<USoundAttenuation>* F = Falloffs.Find(K)) return *F; USoundAttenuation* A = NewObject<USoundAttenuation>(this); A->Attenuation.bAttenuate = true; A->Attenuation.bSpatialize = true; A->Attenuation.AttenuationShapeExtents = FVector(Radius * 0.04f); A->Attenuation.FalloffDistance = Radius; A->Attenuation.DistanceAlgorithm = EAttenuationDistanceModel::NaturalSound; Falloffs.Add(K, A); return A;
}

float AJcFx::FloorAt(const FVector& P) const { double Y = 0; const UJcWorld* W = UJcWorld::Get(this); const jc::V3 V = JcUe::Web(P); return W && W->Nav.HeightAt(V.X, V.Z, Y) && Y < V.Y ? (float)(Y * 100) : 0.f; }

void AJcFx::Impact(const FVector& At, const FVector& Normal, int32 Surface, bool bExit, float Power, bool bFlesh)
{
	if (!GLooks[0].Count || !ChunkMesh || Surface < 0 || Surface >= (int32)UE_ARRAY_COUNT(GLooks)) return; const FJcLook& K = GLooks[Surface]; const float Pw = FMath::Clamp(Power, 0.15f, 1.f), Boost = bExit ? 1.25f : 0.8f; const FLinearColor Cc = bFlesh ? FLinearColor(0.10f, 0.012f, 0.010f) : K.Chunk, Dc = bFlesh ? FLinearColor(0.16f, 0.04f, 0.035f) : K.Dust; const float Floor = FloorAt(At);
	const int32 N = FMath::Max(2, FMath::RoundToInt(K.Count * Pw * Boost));
	for (int32 I = 0; I < N; ++I)
	{
		FBit& B = Chunks[NextChunk]; const bool bSpark = K.bSpark && I < 6 && !bExit; const FVector Out = FMath::VRandCone(Normal, bSpark ? 0.9f : 0.75f); B.P = At + Out * R1(0.5f, 3); B.V = Out * R1(120, 520) * (bSpark ? 2.0f : 1.f) * FMath::Sqrt(Pw); B.Q = FQuat(FMath::VRand(), R1(0, 6)); B.Spin = FMath::VRand() * R1(4, 26); const float S = bSpark ? 0.35f : R1(0.35f, 1.9f) * (bFlesh ? 0.5f : 1.f); B.Size = FVector(S * R1(0.8f, Surface <= 3 ? 5.f : 1.8f), S, S * R1(0.35f, 1.f)) / 100.f; B.Life = bSpark ? R1(0.12f, 0.35f) : R1(4, 9); B.Floor = Floor; B.bRest = false;
		const FLinearColor C = bSpark ? FLinearColor(1.f, 0.55f, 0.2f) : Cc * R1(0.6f, 1.25f); const float D[4] = { C.R, C.G, C.B, bSpark ? 60.f : 0.f }; ChunkMesh->SetCustomData(NextChunk, MakeArrayView(D, 4), false); NextChunk = (NextChunk + 1) % NumChunks;
	}
	for (int32 I = 0; I < (bFlesh ? 1 : 3); ++I)
	{
		FPuff& P = Puffs[NextPuff]; P.P = At + Normal * R1(2, 8); P.V = Normal * R1(30, 130) * Boost + FMath::VRand() * 18; P.Full = P.Life = R1(0.7f, 1.7f) * (bFlesh ? 0.35f : 1.f); P.Size = K.Puff * R1(0.6f, 1.1f) * (0.5f + Pw * 0.7f); P.Alpha = bFlesh ? 0.5f : 0.34f;
		const float D[5] = { Dc.R, Dc.G, Dc.B, 0, R1(0, 1) }; PuffMesh->SetCustomData(NextPuff, MakeArrayView(D, 5), false); NextPuff = (NextPuff + 1) % NumPuffs;
	}
	if (bFlesh) return;
	if (Holes.IsValidIndex(K.Hole) && Holes[K.Hole]) { const float S = (bExit ? R1(3.4f, 5.f) : R1(2.2f, 3.2f)) * (K.Hole == 2 ? 1.5f : 1.f); FRotator Rot = (-Normal).Rotation(); Rot.Roll = R1(0, 360); if (UDecalComponent* D = UGameplayStatics::SpawnDecalAtLocation(this, Holes[K.Hole], FVector(4, S, S), At, Rot, 60)) D->SetFadeScreenSize(0.0008f); }
	if (!bExit && Sounds.IsValidIndex(K.Sound) && Sounds[K.Sound]) UGameplayStatics::PlaySoundAtLocation(this, Sounds[K.Sound], At, 0.35f + 0.45f * Pw, R1(0.85f, 1.15f), 0, Falloff(3000));
}

void AJcFx::Tracer(const FVector& From, const FVector& To) { if (Lines.Num() == 0) return; FLine& L = Lines[NextLine]; L.A = From; L.B = To; L.Life = 0.045f; NextLine = (NextLine + 1) % NumLines; }
void AJcFx::Flash(const FVector& At, float Power) { if (Lights.Num() == 0) return; Lights[NextLight]->SetWorldLocation(At); Glow[NextLight] = Power; NextLight = (NextLight + 1) % NumLights; }
void AJcFx::Shell(const FVector& At, const FVector& Vel) { if (Shells.Num() == 0) return; FBit& B = Shells[NextShell]; B.P = At; B.V = Vel; B.Q = FQuat(FMath::VRand(), R1(0, 6)); B.Spin = FMath::VRand() * R1(14, 34); B.Size = FVector(0.0078f, 0.0078f, 0.032f); B.Life = 14; B.Floor = FloorAt(At) + 0.4f; B.bRest = false; NextShell = (NextShell + 1) % NumShells; }

void AJcFx::Fly(TArray<FBit>& Bits, UInstancedStaticMeshComponent* Mesh, float Dt, float Bounce)
{
	TArray<FTransform> T; T.SetNumUninitialized(Bits.Num()); bool bAny = false;
	for (int32 I = 0; I < Bits.Num(); ++I)
	{
		FBit& B = Bits[I]; if (B.Life > 0)
		{
			bAny = true; B.Life -= Dt; if (!B.bRest)
			{
				B.V.Z -= 980 * Dt; B.V *= 1 - 0.35f * Dt; B.P += B.V * Dt; B.Q = (FQuat(B.Spin.GetSafeNormal(), B.Spin.Size() * Dt) * B.Q).GetNormalized(); if (B.P.Z < B.Floor) { B.P.Z = B.Floor; if (B.V.Z < -60) { B.V = FVector(B.V.X * 0.45, B.V.Y * 0.45, -B.V.Z * Bounce); B.Spin *= 0.5; } else B.bRest = true; }
			}
			const float S = FMath::Clamp(B.Life * 3, 0.f, 1.f); T[I] = FTransform(B.Q, B.P, B.Size * FMath::Max(S, 0.001f));
		}
		else T[I] = FTransform(FQuat::Identity, FVector(0, 0, -10000), FVector(0.0001));
	}
	Mesh->SetVisibility(bAny); if (bAny) Mesh->BatchUpdateInstancesTransforms(0, T, true, true, true);
}

void AJcFx::Tick(float Dt)
{
	Super::Tick(Dt); if (!ChunkMesh) return; Fly(Chunks, ChunkMesh, Dt, 0.28f); Fly(Shells, ShellMesh, Dt, 0.42f);
	const APlayerCameraManager* Cam = UGameplayStatics::GetPlayerCameraManager(this, 0); const FVector Eye = Cam ? Cam->GetCameraLocation() : FVector::ZeroVector; TArray<FTransform> T; T.SetNumUninitialized(Puffs.Num()); bool bAny = false;
	for (int32 I = 0; I < Puffs.Num(); ++I)
	{
		FPuff& P = Puffs[I]; T[I] = FTransform(FQuat::Identity, FVector(0, 0, -10000), FVector(0.0001)); if (P.Life <= 0) continue; bAny = true; P.Life -= Dt; P.V *= FMath::Exp(-3.2f * Dt); P.V.Z += 6 * Dt; P.P += P.V * Dt; const float A = 1 - FMath::Clamp(P.Life / P.Full, 0.f, 1.f), S = P.Size * (0.6f + 2.4f * FMath::Sqrt(A));
		T[I] = FTransform(FRotationMatrix::MakeFromZ(Eye - P.P).ToQuat(), P.P, FVector(S / 50.f)); PuffMesh->SetCustomDataValue(I, 3, P.Alpha * (1 - A) * FMath::Min(1.f, A * 12), false);
	}
	PuffMesh->SetVisibility(bAny); if (bAny) PuffMesh->BatchUpdateInstancesTransforms(0, T, true, true, true);
	T.SetNumUninitialized(Lines.Num()); bAny = false; for (int32 I = 0; I < Lines.Num(); ++I)
	{
		FLine& L = Lines[I]; T[I] = FTransform(FQuat::Identity, FVector(0, 0, -10000), FVector(0.0001)); if (L.Life <= 0) continue; bAny = true; const float A = 1 - L.Life / 0.045f; L.Life -= Dt; const FVector D = L.B - L.A; const double Len = D.Size(); if (Len < 150) continue; const double S = FMath::Min(Len, 700.0), M = FMath::Lerp(S * 0.5, Len - S * 0.5, (double)A); T[I] = FTransform(D.Rotation(), L.A + D / Len * M, FVector(S / 100, 0.006, 0.006));
	}
	LineMesh->SetVisibility(bAny); if (bAny) LineMesh->BatchUpdateInstancesTransforms(0, T, true, true, true);
	for (int32 I = 0; I < Lights.Num(); ++I) { Glow[I] *= FMath::Exp(-55.f * Dt); const bool bOn = Glow[I] > 0.02f; Lights[I]->SetVisibility(bOn); if (bOn) Lights[I]->SetIntensity(Glow[I] * 260); }
}
