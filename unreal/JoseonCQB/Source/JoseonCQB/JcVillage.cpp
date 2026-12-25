#include "JcVillage.h"
#include "JoseonCQB.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/PostProcessComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/VolumetricCloudComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

AJcVillage::AJcVillage()
{
	PrimaryActorTick.bCanEverTick = true; Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root")); SetRootComponent(Root); Root->SetMobility(EComponentMobility::Static);
	Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun")); Sun->SetupAttachment(Root); Sun->SetMobility(EComponentMobility::Movable); Sun->SetAtmosphereSunLight(true); Sun->LightSourceAngle = 0.55f; Sun->bUseTemperature = false;
	Air = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Air")); Air->SetupAttachment(Root); Cloud = CreateDefaultSubobject<UVolumetricCloudComponent>(TEXT("Cloud")); Cloud->SetupAttachment(Root);
	Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky")); Sky->SetupAttachment(Root); Sky->SetMobility(EComponentMobility::Movable); Sky->bRealTimeCapture = true;
	Fog = CreateDefaultSubobject<UExponentialHeightFogComponent>(TEXT("Fog")); Fog->SetupAttachment(Root); Fog->SetVolumetricFog(true);
	Grade = CreateDefaultSubobject<UPostProcessComponent>(TEXT("Grade")); Grade->SetupAttachment(Root); Grade->bUnbound = true;
	Walk = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Walk")); Walk->SetupAttachment(Root); Walk->SetMobility(EComponentMobility::Static); Walk->SetHiddenInGame(true); Walk->SetVisibility(false); Walk->SetCastShadow(false); Walk->SetCollisionProfileName(TEXT("BlockAll")); Walk->SetCanEverAffectNavigation(false);
}

int32 AJcVillage::Place(const TCHAR* Json, const TCHAR* Bin, const TCHAR* Folder, int32& Missing)
{
	const FString Dir = FPaths::ProjectDir() / TEXT("Import"); FString Text; TArray<uint8> Raw; TSharedPtr<FJsonObject> O; if (!FFileHelper::LoadFileToString(Text, *(Dir / Json)) || !FFileHelper::LoadFileToArray(Raw, *(Dir / Bin)) || !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), O) || !O.IsValid()) { UE_LOG(LogJoseon, Error, TEXT("Import/%s 를 읽을 수 없다"), Json); ++Missing; return 0; }
	const int32 F = (int32)O->GetIntegerField(TEXT("instanceFloats")), Total = (int32)O->GetIntegerField(TEXT("instances")); if (F != 19 || Raw.Num() != Total * F * 4) { UE_LOG(LogJoseon, Error, TEXT("%s 의 크기가 다르다"), Bin); ++Missing; return 0; } const float* R = reinterpret_cast<const float*>(Raw.GetData()); int32 Count = 0;
	for (const TSharedPtr<FJsonValue>& V : O->GetArrayField(TEXT("meshes")))
	{
		const TSharedPtr<FJsonObject> M = V->AsObject(); const FString Name = M->GetStringField(TEXT("name")); const int32 First = (int32)M->GetIntegerField(TEXT("first")), N = (int32)M->GetIntegerField(TEXT("count")); UStaticMesh* Mesh = LoadObject<UStaticMesh>(nullptr, *FString::Printf(TEXT("/Game/Village/%s/%s.%s"), Folder, *Name, *Name)); if (!Mesh) { UE_LOG(LogJoseon, Error, TEXT("모양이 없다: %s"), *Name); ++Missing; continue; }
		UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this, FName(*(TEXT("I_") + Name)), RF_Transactional); C->SetupAttachment(Root); C->SetMobility(EComponentMobility::Static); C->SetStaticMesh(Mesh); FString Mat; if (M->TryGetStringField(TEXT("material"), Mat)) { if (UMaterialInterface* Mi = LoadObject<UMaterialInterface>(nullptr, *FString::Printf(TEXT("/Game/Village/Materials/MI_%s.MI_%s"), *Mat, *Mat))) C->SetMaterial(0, Mi); else { UE_LOG(LogJoseon, Error, TEXT("재질이 없다: %s"), *Mat); ++Missing; } }
		C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetCanEverAffectNavigation(false); C->SetCastShadow(M->GetBoolField(TEXT("shadow"))); C->SetNumCustomDataFloats(9); AddInstanceComponent(C); C->RegisterComponent(); TArray<FTransform> T; T.Reserve(N);
		for (int32 I = 0; I < N; ++I) { const float* X = R + (First + I) * F; T.Add(FTransform(FQuat(X[3], X[4], X[5], X[6]), FVector(X[0], X[1], X[2]), FVector(X[7], X[8], X[9]))); }
		C->AddInstances(T, false); for (int32 I = 0; I < N; ++I) C->SetCustomData(I, MakeArrayView(R + (First + I) * F + 10, 9), false); C->MarkRenderStateDirty(); Parts.Add(C); Count += N; // 색 3, 나뭇결 축 3, 무늬 밀기 3
	}
	return Count;
}

int32 AJcVillage::Rebuild()
{
	Modify(); for (UInstancedStaticMeshComponent* C : Parts) if (C) { RemoveInstanceComponent(C); C->DestroyComponent(); } for (UPointLightComponent* L : Lamps) if (L) { RemoveInstanceComponent(L); L->DestroyComponent(); } Parts.Reset(); Lamps.Reset(); LampPower.Reset();
	int32 Missing = 0; int32 Count = Place(TEXT("village.json"), TEXT("village.bin"), TEXT("Meshes"), Missing); Count += Place(TEXT("models.json"), TEXT("models.bin"), TEXT("Models"), Missing);
	if (UStaticMesh* M = LoadObject<UStaticMesh>(nullptr, TEXT("/Game/Village/Meshes/SM_Collision.SM_Collision"))) Walk->SetStaticMesh(M); else { UE_LOG(LogJoseon, Error, TEXT("충돌 모양이 없다")); ++Missing; }
	FString Text; TSharedPtr<FJsonObject> O; if (FFileHelper::LoadFileToString(Text, *(FPaths::ProjectDir() / TEXT("Import/village.json"))) && FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), O) && O.IsValid())
	{
		for (const TSharedPtr<FJsonValue>& V : O->GetArrayField(TEXT("foliage"))) // 솔잎과 풀은 통째로 한 덩이씩이다
		{
			const TSharedPtr<FJsonObject> M = V->AsObject(); const FString Name = M->GetStringField(TEXT("name")), Mat = M->GetStringField(TEXT("material")); UStaticMesh* Mesh = LoadObject<UStaticMesh>(nullptr, *FString::Printf(TEXT("/Game/Village/Meshes/%s.%s"), *Name, *Name)); UMaterialInterface* Mi = LoadObject<UMaterialInterface>(nullptr, *FString::Printf(TEXT("/Game/Village/Materials/MI_%s.MI_%s"), *Mat, *Mat)); if (!Mesh || !Mi) { UE_LOG(LogJoseon, Error, TEXT("솔잎이나 풀이 없다: %s"), *Name); ++Missing; continue; }
			UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this, FName(*(TEXT("I_") + Name)), RF_Transactional); C->SetupAttachment(Root); C->SetMobility(EComponentMobility::Static); C->SetStaticMesh(Mesh); C->SetMaterial(0, Mi); C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetCanEverAffectNavigation(false); C->SetCastShadow(M->GetBoolField(TEXT("shadow"))); AddInstanceComponent(C); C->RegisterComponent(); C->AddInstance(FTransform::Identity); Parts.Add(C); ++Count;
		}
		const TSharedPtr<FJsonObject> Lp = O->GetObjectField(TEXT("lamp")); auto Col = [&](const TCHAR* K) { const auto& A = Lp->GetArrayField(K); return FLinearColor((float)A[0]->AsNumber(), (float)A[1]->AsNumber(), (float)A[2]->AsNumber()); };
		auto Add = [&](const TCHAR* List, const TCHAR* Prefix, const FLinearColor& C, float Power, float Radius) { int32 I = 0; for (const TSharedPtr<FJsonValue>& V : O->GetArrayField(List)) { const auto& P = V->AsArray(); UPointLightComponent* L = NewObject<UPointLightComponent>(this, FName(*FString::Printf(TEXT("%s_%d"), Prefix, I++)), RF_Transactional); L->SetupAttachment(Root); L->SetMobility(EComponentMobility::Movable); L->SetRelativeLocation(FVector(P[0]->AsNumber(), P[1]->AsNumber(), P[2]->AsNumber())); L->SetIntensityUnits(ELightUnits::Candelas); L->SetIntensity(Power); L->SetLightColor(C); L->SetAttenuationRadius(Radius); L->SetSourceRadius(6); L->SetCastShadows(true); AddInstanceComponent(L); L->RegisterComponent(); Lamps.Add(L); LampPower.Add(Power); } };
		Add(TEXT("lanterns"), TEXT("Lamp"), Col(TEXT("color")), (float)Lp->GetNumberField(TEXT("candela")), 750); Add(TEXT("fires"), TEXT("Fire"), Col(TEXT("fireColor")), (float)Lp->GetNumberField(TEXT("fire")), 1100);
	}
	SetMood(bStartAtNight); MarkPackageDirty(); UE_LOG(LogJoseon, Display, TEXT("마을: 자리 %d, 묶음 %d, 등불 %d, 없는 것 %d"), Count, Parts.Num(), Lamps.Num(), Missing); return Missing ? -Missing : Count;
}

void AJcVillage::SetMood(bool bNight)
{
	bNightNow = bNight; const float Elev = bNight ? 32.f : 36.f, Azim = bNight ? 38.f : 224.f; // 웹판 trial1.js 의 해와 달 자리. 방위 0 = 북, 시계 방향
	const float E = FMath::DegreesToRadians(Elev), A = FMath::DegreesToRadians(Azim); const FVector To(FMath::Sin(A) * FMath::Cos(E), -FMath::Cos(A) * FMath::Cos(E), FMath::Sin(E)); Sun->SetWorldRotation((-To).Rotation()); Sun->SetIntensity(bNight ? 0.22f : 10.f); Sun->SetLightColor(bNight ? FLinearColor(0.50f, 0.68f, 1.f) : FLinearColor(1.f, 0.93f, 0.82f)); Sun->SetLightSourceAngle(bNight ? 1.2f : 0.55f); Sun->SetVolumetricScatteringIntensity(bNight ? 2.2f : 1.f);
	Sky->SetIntensity(bNight ? 1.4f : 1.f); // 밤하늘은 달빛을 받은 대기다 Fog->SetFogDensity(bNight ? 0.035f : 0.012f); Fog->SetFogHeightFalloff(0.16f); Fog->SetFogInscatteringColor(bNight ? FLinearColor(0.0035f, 0.0055f, 0.010f) : FLinearColor(0.10f, 0.11f, 0.12f)); Fog->SetVolumetricFogExtinctionScale(bNight ? 1.6f : 0.8f); Fog->SetVolumetricFogScatteringDistribution(0.55f);
	for (int32 I = 0; I < Lamps.Num(); ++I) if (Lamps[I]) { const bool bFire = Lamps[I]->GetName().StartsWith(TEXT("Fire")); Lamps[I]->SetVisibility(bNight || bFire); Lamps[I]->SetIntensity(LampPower[I]); }
	FPostProcessSettings& S = Grade->Settings; S.bOverride_AutoExposureMethod = true; S.AutoExposureMethod = AEM_Histogram; S.bOverride_AutoExposureMinBrightness = S.bOverride_AutoExposureMaxBrightness = S.bOverride_AutoExposureBias = true; S.AutoExposureMinBrightness = bNight ? -2.f : 1.f; S.AutoExposureMaxBrightness = bNight ? 1.5f : 5.f; S.AutoExposureBias = bNight ? -0.6f : 0.f;
	S.bOverride_ColorSaturation = S.bOverride_ColorContrast = true; S.ColorSaturation = FVector4(1, 1, 1, bNight ? 0.85 : 0.80); S.ColorContrast = FVector4(1, 1, 1, 1.07); S.bOverride_FilmGrainIntensity = true; S.FilmGrainIntensity = 0.22f; S.bOverride_VignetteIntensity = true; S.VignetteIntensity = 0.42f; S.bOverride_MotionBlurAmount = true; S.MotionBlurAmount = 0.2f; S.bOverride_BloomIntensity = true; S.BloomIntensity = bNight ? 0.9f : 0.45f;
	S.bOverride_DynamicGlobalIlluminationMethod = S.bOverride_ReflectionMethod = true; S.DynamicGlobalIlluminationMethod = EDynamicGlobalIlluminationMethod::Lumen; S.ReflectionMethod = EReflectionMethod::Lumen; Grade->MarkRenderStateDirty();
}

void AJcVillage::BeginPlay() { Super::BeginPlay(); SetMood(bStartAtNight); }

void AJcVillage::Tick(float Dt)
{
	Super::Tick(Dt); if (!bNightNow) return; const float T = GetWorld()->GetTimeSeconds(); for (int32 I = 0; I < Lamps.Num(); ++I) if (Lamps[I]) { const bool bFire = LampPower[I] > 8; const float A = bFire ? 0.22f : 0.07f, P = I * 1.7f; Lamps[I]->SetIntensity(LampPower[I] * (1 + A * (FMath::Sin(T * 7.1f + P) * 0.5f + FMath::Sin(T * 12.7f + P * 2.3f) * 0.3f + FMath::Sin(T * 2.3f + P) * 0.4f))); }
}
