#include "JcEnemy.h"
#include "JoseonCQB.h"
#include "JcCharacter.h"
#include "JcFx.h"
#include "JcMovement.h"
#include "JcWorld.h"
#include "Components/CapsuleComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"

AJcEnemy::AJcEnemy(const FObjectInitializer& Init) : Super(Init.SetDefaultSubobjectClass<UJcMovement>(ACharacter::CharacterMovementComponentName))
{
	PrimaryActorTick.bCanEverTick = true; AutoPossessAI = EAutoPossessAI::Disabled; AIControllerClass = nullptr; GetCapsuleComponent()->InitCapsuleSize(34.f, 92.5f); GetMesh()->SetVisibility(false); GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Skin = CreateDefaultSubobject<UPoseableMeshComponent>(TEXT("Skin")); Skin->SetupAttachment(GetCapsuleComponent()); Skin->SetUsingAbsoluteLocation(true); Skin->SetUsingAbsoluteRotation(true); Skin->SetCollisionEnabled(ECollisionEnabled::NoCollision); Skin->BoundsScale = 2.f;
	for (const TCHAR* N : { TEXT("Body"), TEXT("Mag"), TEXT("Bolt"), TEXT("Glass") }) { UStaticMeshComponent* C = CreateDefaultSubobject<UStaticMeshComponent>(FName(*FString::Printf(TEXT("Gun%s"), N))); C->SetupAttachment(GetCapsuleComponent()); C->SetUsingAbsoluteLocation(true); C->SetUsingAbsoluteRotation(true); C->SetUsingAbsoluteScale(true); C->SetCollisionEnabled(ECollisionEnabled::NoCollision); GunParts.Add(C); }
}

void AJcEnemy::BeginPlay()
{
	Super::BeginPlay(); Move = Cast<UJcMovement>(GetCharacterMovement()); if (Move) { Move->Response = 11.f; Move->Stop = 11.f; }
	if (USkeletalMesh* M = LoadObject<USkeletalMesh>(nullptr, TEXT("/Game/Village/Actors/SK_Enemy.SK_Enemy"))) Skin->SetSkinnedAssetAndUpdate(M); const TCHAR* Names[] = { TEXT("Body"), TEXT("Mag"), TEXT("Bolt"), TEXT("Glass") };
	for (int32 I = 0; I < GunParts.Num(); ++I) GunParts[I]->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, *FString::Printf(TEXT("/Game/Village/Actors/SM_Carbine_%s.SM_Carbine_%s"), Names[I], Names[I])));
	for (const TCHAR* S : { TEXT("carbine_0"), TEXT("carbine_1") }) Shots.Add(LoadObject<USoundBase>(nullptr, *FString::Printf(TEXT("/Game/Village/Audio/%s.%s"), S, S))); Step = LoadObject<USoundBase>(nullptr, TEXT("/Game/Village/Audio/step.step"));
}

void AJcEnemy::EndPlay(const EEndPlayReason::Type Reason) { if (UJcWorld* W = UJcWorld::Get(this)) W->Enemies.Remove(this); Super::EndPlay(Reason); }

/** 언리얼이 읽은 뼈대와 우리 뼈대를 이름으로 잇는다. 기준 자세의 축이 달라도 맞도록 차이를 미리 구해 둔다 */
void AJcEnemy::BindBones()
{
	const UJcWorld* W = UJcWorld::Get(this); const USkeletalMesh* M = Cast<USkeletalMesh>(Skin->GetSkinnedAsset()); if (!M) { UE_LOG(LogJoseon, Error, TEXT("인물 메시가 없다")); return; }
	const FReferenceSkeleton& R = M->GetRefSkeleton(); const TArray<FTransform>& Rest = R.GetRefBonePose(); const int32 N = R.GetNum(); RigOf.Init(-1, N); Fix.Init(FTransform::Identity, N); RestLocal = Rest; TArray<FTransform> Cs; Cs.SetNum(N); int32 Found = 0; double Worst = 0;
	for (int32 I = 0; I < N; ++I)
	{
		const int32 P = R.GetParentIndex(I); Cs[I] = P < 0 ? Rest[I] : Rest[I] * Cs[P]; const int32 K = W->Rig.Find(TCHAR_TO_UTF8(*R.GetBoneName(I).ToString())); RigOf[I] = K; if (K < 0) continue; ++Found;
		const FTransform Bind(JcUe::Rot(W->Rig.Bind[K].Q), JcUe::At(W->Rig.Bind[K].P)); Fix[I] = Cs[I] * Bind.Inverse(); Worst = FMath::Max(Worst, FVector::Dist(Cs[I].GetLocation(), Bind.GetLocation()));
	}
	if (Found != (int32)W->Rig.Names.size() || Worst > 0.5) UE_LOG(LogJoseon, Error, TEXT("인물 뼈대가 다르다: 찾은 뼈 %d/%d, 기준 자세 어긋남 %.2f cm. 가져오기 설정(축, 배율)을 확인해야 한다"), Found, (int32)W->Rig.Names.size(), Worst);
	else UE_LOG(LogJoseon, Display, TEXT("인물 뼈대 확인: 뼈 %d, 어긋남 %.3f cm"), Found, Worst);
}

void AJcEnemy::Respawn()
{
	UJcWorld* W = UJcWorld::Get(this); FVector Far = W->SpawnOut.At; const AJcCharacter* P = W->Player.Get(); double Best = -1;
	for (int32 T = 0; T < 6 && W->PostsOut.size(); ++T) { const FVector A = JcUe::At(W->PostsOut[(size_t)FMath::RandHelper((int32)W->PostsOut.size())]); const double D = P ? FVector::Dist2D(A, P->GetActorLocation()) : 0; if (D > Best) { Best = D; Far = A; } }
	Health = W->EnemyHealth; DeadFor = 0; const jc::V3 At = JcUe::Web(Far); SetActorEnableCollision(true); GetCharacterMovement()->SetMovementMode(MOVE_Walking); SetActorLocation(Far + FVector(0, 0, GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 2), false, nullptr, ETeleportType::TeleportPhysics); GetCharacterMovement()->Velocity = FVector::ZeroVector; ShownY = At.Y; Brain.Reset(At, FMath::FRandRange(-3.f, 3.f)); Body.Revive(Brain.Body());
}

bool AJcEnemy::Hurt(float Damage, const FVector& Dir, AActor* By)
{
	if (!Alive()) return false; Health -= Damage; Body.Jolt(); if (const AJcCharacter* P = Cast<AJcCharacter>(By)) Brain.Hurt(Damage, P->AsFoe()); if (Health > 0) return false;
	Health = 0; DeadFor = 0; const jc::V3 D = JcUe::WebDir(Dir); const double Face = Brain.Yaw + jc::Pi, Way = std::atan2(D.X, D.Z); bool bBack = std::sin(Face) * D.X + std::cos(Face) * D.Z < 0; const double Turn = bBack ? Way + jc::Pi : Way; const jc::V3 A = JcUe::Web(GetActorLocation()); jc::FHit H; const UJcWorld* W = UJcWorld::Get(this);
	auto Room = [&](double S) { return !W->Ballistics.Raycast(A.X, A.Y - 0.4, A.Z, std::sin(Way) * S, 0, std::cos(Way) * S, 1.1, jc::FWorld::LayerStatic, H); }; if (!Room(1) && Room(-1)) bBack = !bBack; // 넘어질 자리가 막혔으면 반대로
	Body.Die(Turn, bBack); Move->Want = FVector::ZeroVector; SetActorEnableCollision(false); GetCharacterMovement()->DisableMovement(); return true;
}

void AJcEnemy::ShowBody()
{
	const FVector Base = JcUe::At(Brain.Pos); Skin->SetWorldLocationAndRotation(Base, FQuat::Identity); const int32 N = RigOf.Num(); const USkeletalMesh* M = Cast<USkeletalMesh>(Skin->GetSkinnedAsset()); if (!M || Skin->BoneSpaceTransforms.Num() != N) return; const FReferenceSkeleton& R = M->GetRefSkeleton(); TArray<FTransform> Cs; Cs.SetNum(N);
	for (int32 I = 0; I < N; ++I)
	{
		const int32 P = R.GetParentIndex(I), K = RigOf[I]; const FTransform Up = P < 0 ? FTransform::Identity : Cs[P]; if (K < 0) { Cs[I] = RestLocal[I] * Up; Skin->BoneSpaceTransforms[I] = RestLocal[I]; continue; }
		Cs[I] = Fix[I] * FTransform(JcUe::Rot(Body.World[K].Q), JcUe::At(Body.World[K].P) - Base); Skin->BoneSpaceTransforms[I] = Cs[I].GetRelativeTransform(Up);
	}
	Skin->MarkRefreshTransformDirty(); Skin->RefreshBoneTransforms(); for (UStaticMeshComponent* G : GunParts) { G->SetWorldLocationAndRotation(JcUe::At(Body.GunP), JcUe::Rot(Body.GunQ)); G->SetWorldScale3D(FVector(Body.Def.GunScale)); }
}

void AJcEnemy::Tick(float Dt)
{
	Super::Tick(Dt); UJcWorld* W = UJcWorld::Get(this); if (!W || !W->Ready()) return; Dt = FMath::Min(Dt, 0.05f);
	if (!bStarted) { bStarted = true; Body.Init(&W->Rig, W->Body); Brain.Init(&W->Ballistics, &W->Nav, W->Brain, W->PostsOut, (uint32)(Seed * 977 + 13)); BindBones(); W->Enemies.AddUnique(this); Respawn(); }
	if (!Alive()) { DeadFor += Dt; Body.Pose(Brain.Body(), Dt); ShowBody(); if (DeadFor > 6) Respawn(); return; }
	const FVector Feet = GetActorLocation() - FVector(0, 0, GetCapsuleComponent()->GetScaledCapsuleHalfHeight()); const jc::V3 F = JcUe::Web(Feet); ShownY += (F.Y - ShownY) * (1 - FMath::Exp(-16.0 * Dt)); Brain.Pos = { F.X, ShownY, F.Z }; const FVector V = GetVelocity(); Brain.Vel = { V.X / 100, 0, V.Y / 100 };
	const jc::FFoe Foe = W->Player.IsValid() ? W->Player->AsFoe() : jc::FFoe(); const bool bFire = Brain.Tick(Dt, Foe, Body.Eye); Move->Want = FVector(Brain.Want.X, Brain.Want.Z, 0) * 100; Body.Pose(Brain.Body(), Dt); ShowBody();
	if (bFire)
	{
		const double Y = Brain.Yaw, P = Brain.Pitch, Spread = Brain.Gun.SpreadDeg() * jc::Deg, Rr = std::sqrt(FMath::FRand()) * Spread, Aa = FMath::FRand() * 2 * jc::Pi; jc::V3 D{ -std::sin(Y) * std::cos(P), std::sin(P), -std::cos(Y) * std::cos(P) }; const jc::V3 Rt{ std::cos(Y), 0, -std::sin(Y) }, Up = Rt.Cross(D); D = (D + Rt * (std::cos(Aa) * std::tan(Rr)) + Up * (std::sin(Aa) * std::tan(Rr))).Unit();
		const FVector Mz = JcUe::At(Body.Muzzle); W->Fire(this, JcUe::At(Body.Eye), JcUe::Dir(D), *Brain.Gun.W, Mz); Body.Recoil(); if (AJcFx* Fx = W->Fx()) { Fx->Flash(Mz, 1); Fx->Shell(JcUe::At(Body.GunP) + FVector(0, 0, 6), JcUe::Dir(Rt) * 230 + FVector(0, 0, 160)); if (USoundBase* S = Shots[FMath::RandHelper(Shots.Num())]) UGameplayStatics::PlaySoundAtLocation(this, S, Mz, 1.f, FMath::FRandRange(0.95f, 1.05f), 0, Fx->Falloff(9000)); }
	}
	Walked += V.Size2D() * Dt; if (Walked > (Brain.bSprinting ? 170 : 115)) { Walked = 0; if (AJcFx* Fx = W->Fx()) if (Step) UGameplayStatics::PlaySoundAtLocation(this, Step, Feet, Brain.bSprinting ? 0.9f : 0.5f, FMath::FRandRange(0.9f, 1.1f), 0, Fx->Falloff(1800)); }
}
