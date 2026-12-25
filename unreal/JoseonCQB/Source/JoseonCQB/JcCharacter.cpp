#include "JcCharacter.h"
#include "JoseonCQB.h"
#include "JcEnemy.h"
#include "JcFx.h"
#include "JcMovement.h"
#include "JcVillage.h"
#include "JcWorld.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/StaticMesh.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Misc/App.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "RHI.h"
#include "RHIStats.h"
#include "Sound/SoundBase.h"
#include "UnrealClient.h"

enum EPart { PBody, PMag, PBolt, PArmL, PArmR, PGlass, PFlashA, PFlashB };

void AJcCharacter::FSpring::Step(float Dt, float K, float C, const FVector& To) { const int32 N = FMath::Max(1, FMath::CeilToInt(Dt * 240)); const float H = Dt / N; for (int32 I = 0; I < N; ++I) { V += ((To - X) * K - V * C) * H; X += V * H; } }

AJcCharacter::AJcCharacter(const FObjectInitializer& Init) : Super(Init.SetDefaultSubobjectClass<UJcMovement>(ACharacter::CharacterMovementComponentName))
{
	PrimaryActorTick.bCanEverTick = true; PrimaryActorTick.TickGroup = TG_PostPhysics; GetCapsuleComponent()->InitCapsuleSize(34.f, 89.f); bUseControllerRotationYaw = false; GetMesh()->SetVisibility(false);
	Eye = CreateDefaultSubobject<UCameraComponent>(TEXT("Eye")); Eye->SetupAttachment(GetCapsuleComponent()); Eye->SetUsingAbsoluteLocation(true); Eye->SetUsingAbsoluteRotation(true); Eye->bUsePawnControlRotation = false; Eye->PostProcessBlendWeight = 0; Eye->SetEnableFirstPersonFieldOfView(true); Eye->SetEnableFirstPersonScale(true); Eye->SetFirstPersonScale(0.6f);
	Hand = CreateDefaultSubobject<USceneComponent>(TEXT("Hand")); Hand->SetupAttachment(Eye);
	for (const TCHAR* N : { TEXT("Body"), TEXT("Mag"), TEXT("Bolt"), TEXT("ArmL"), TEXT("ArmR"), TEXT("Glass"), TEXT("FlashA"), TEXT("FlashB") })
	{
		UStaticMeshComponent* C = CreateDefaultSubobject<UStaticMeshComponent>(FName(N)); C->SetupAttachment(Hand); C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetFirstPersonPrimitiveType(EFirstPersonPrimitiveType::FirstPerson); C->SetCastShadow(false); C->SetReceivesDecals(false); Parts.Add(C);
	}
}

void AJcCharacter::BeginPlay()
{
	Super::BeginPlay(); Move = Cast<UJcMovement>(GetCharacterMovement()); const TCHAR* Names[] = { TEXT("Body"), TEXT("Mag"), TEXT("Bolt"), TEXT("ArmL"), TEXT("ArmR"), TEXT("Glass") };
	for (int32 I = PBody; I <= PGlass; ++I) { Parts[I]->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, *FString::Printf(TEXT("/Game/Village/Actors/SM_Carbine_%s.SM_Carbine_%s"), Names[I], Names[I]))); Parts[I]->SetRelativeRotation(FRotator(0, 90, 0)); } // 총 모양은 -Y 가 앞이다
	for (int32 I = PFlashA; I <= PFlashB; ++I) { Parts[I]->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Plane.Plane"))); if (UMaterialInterface* M = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/Village/Materials/M_Flash.M_Flash"))) Parts[I]->SetMaterial(0, M); Parts[I]->SetVisibility(false); }
	for (const TCHAR* S : { TEXT("carbine_0"), TEXT("carbine_1") }) Shots.Add(LoadObject<USoundBase>(nullptr, *FString::Printf(TEXT("/Game/Village/Audio/%s.%s"), S, S))); Step = LoadObject<USoundBase>(nullptr, TEXT("/Game/Village/Audio/step.step")); Click = LoadObject<USoundBase>(nullptr, TEXT("/Game/Village/Audio/hit_metal.hit_metal"));
	Gun.Reset(jc::FindWeapon("CARBINE")); if (UJcWorld* W = UJcWorld::Get(this)) W->Player = this;
}

void AJcCharacter::Respawn()
{
	const UJcWorld* W = UJcWorld::Get(this); Health = 100; DeadFor = 0; Gun.Reset(Gun.W); SetActorLocation(W->SpawnIn.At + FVector(0, 0, GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 3), false, nullptr, ETeleportType::TeleportPhysics); GetCharacterMovement()->Velocity = FVector::ZeroVector; AimYaw = W->SpawnIn.Yaw; AimPitch = 0; LastZ = GetActorLocation().Z - GetCapsuleComponent()->GetScaledCapsuleHalfHeight(); StepZ = 0;
}

jc::FFoe AJcCharacter::AsFoe() const { jc::FFoe F; const float H = GetCapsuleComponent()->GetScaledCapsuleHalfHeight(); F.Feet = JcUe::Web(GetActorLocation() - FVector(0, 0, H)); F.Height = H * 2 / 100; const FVector V = GetVelocity(); F.Vel = { V.X / 100, 0, V.Y / 100 }; F.bAlive = Alive() && !bBench; return F; }

void AJcCharacter::Capsules(std::vector<jc::FCapsule>& Out) const
{
	Out.clear(); const jc::FFoe F = AsFoe(); const jc::V3 A = F.Feet; const double H = F.Height; auto Add = [&](double Lo, double Hi, double R, jc::EZone Z) { Out.push_back({ { A.X, A.Y + Lo, A.Z }, { A.X, A.Y + Hi, A.Z }, R, Z }); };
	Add(H - 0.16, H - 0.11, 0.13, jc::EZone::Head); Add(H * 0.52, H - 0.42, 0.2, jc::EZone::Torso); Add(0.16, H * 0.5, 0.15, jc::EZone::Limb);
}

bool AJcCharacter::Hurt(float Damage, const FVector& From) { if (!Alive() || bBench) return false; Health -= Damage; HurtAge = 0; HurtFrom = From; Punch.V += FVector(FMath::FRandRange(40.f, 90.f), FMath::FRandRange(-60.f, 60.f), FMath::FRandRange(-70.f, 70.f)); if (Health > 0) return false; Health = 0; DeadFor = 0; return true; }

void AJcCharacter::Aim(float)
{
	const APlayerController* PC = Cast<APlayerController>(GetController()); if (!PC) return; float X = 0, Y = 0; PC->GetInputMouseDelta(X, Y); const double S = 0.0023 * (180 / jc::Pi) * FMath::Lerp(1.0, 0.78, Gun.Ads); // 웹판과 같은 감도 (라디안/칸)
	AimYaw = FRotator::NormalizeAxis(AimYaw + X * S); AimPitch = FMath::Clamp(AimPitch + Y * S, -86.0, 86.0); Lag.V += FVector(0, -X, -Y) * 1.6f;
}

void AJcCharacter::Walk(float Dt)
{
	const APlayerController* PC = Cast<APlayerController>(GetController()); if (!PC || !Move) return; auto Key = [&](const FKey& K) { return PC->IsInputKeyDown(K) ? 1.f : 0.f; }; const bool bLive = Alive() && !bBench;
	const float F = bLive ? Key(EKeys::W) - Key(EKeys::S) : 0, R = bLive ? Key(EKeys::D) - Key(EKeys::A) : 0; const bool bCrouchKey = PC->IsInputKeyDown(EKeys::LeftControl) || PC->IsInputKeyDown(EKeys::C), bSprint = F > 0 && PC->IsInputKeyDown(EKeys::LeftShift) && !Move->IsCrouching() && !Gun.bReloading && !PC->IsInputKeyDown(EKeys::RightMouseButton) && !PC->IsInputKeyDown(EKeys::LeftMouseButton);
	const FRotator Yaw(0, AimYaw, 0); const FVector D = (Yaw.RotateVector(FVector(F, R, 0))).GetSafeNormal(); Move->Want = D * (Move->IsCrouching() ? 220 : bSprint ? 670 : 420) * Gun.MoveMul(); AddMovementInput(D); if (bLive && bCrouchKey) Crouch(); else UnCrouch(); if (bLive && PC->WasInputKeyJustPressed(EKeys::SpaceBar)) Jump(); else StopJumping();
	Sprint01 = FMath::FInterpTo(Sprint01, bSprint ? 1.f : 0.f, Dt, 9.f); const float Half = GetCapsuleComponent()->GetScaledCapsuleHalfHeight(), Feet = GetActorLocation().Z - Half; const bool bFalling = Move->IsFalling(); if (!bFalling && !bWasFalling) StepZ = FMath::Clamp(StepZ + LastZ - Feet, -45.f, 45.f); StepZ *= FMath::Exp(-14.f * Dt); LastZ = Feet; // 턱을 오를 때 눈높이가 튀지 않게
	if (bWasFalling && !bFalling) { Drop.V.Z -= 95; if (Step) UGameplayStatics::PlaySound2D(this, Step, 0.9f, 0.8f); } bWasFalling = bFalling; EyeZ = FMath::FInterpTo(EyeZ, Half * 2 - 14, Dt, 13.f);
	const float Speed = GetVelocity().Size2D(); Bob = FMath::FInterpTo(Bob, bFalling ? 0.f : Speed / 420.f, Dt, 8.f); Walked += bFalling ? 0 : Speed * Dt; static constexpr float Stride = 155; if (FMath::FloorToInt(Walked / Stride) != FMath::FloorToInt((Walked - Speed * Dt) / Stride) && !bFalling && Step) UGameplayStatics::PlaySound2D(this, Step, Move->IsCrouching() ? 0.15f : bSprint ? 0.75f : 0.45f, FMath::FRandRange(0.88f, 1.12f));
}

void AJcCharacter::Shoot(float Dt)
{
	const APlayerController* PC = Cast<APlayerController>(GetController()); if (!PC) return; UJcWorld* W = UJcWorld::Get(this); const bool bLive = Alive() && !bBench, bTrig = bLive && PC->IsInputKeyDown(EKeys::LeftMouseButton) && Sprint01 < 0.5f; const bool bReload = bLive && (PC->WasInputKeyJustPressed(EKeys::R) || (Gun.Ammo == 0 && PC->WasInputKeyJustPressed(EKeys::LeftMouseButton)));
	if (bTrig && Gun.Ammo == 0 && !Gun.bReloading && PC->WasInputKeyJustPressed(EKeys::LeftMouseButton) && Click) UGameplayStatics::PlaySound2D(this, Click, 0.12f, 1.9f); const bool bFire = Gun.Update(Dt, bTrig, bLive && PC->IsInputKeyDown(EKeys::RightMouseButton) && Sprint01 < 0.5f, bReload);
	const FVector V = GetVelocity(); Spread = (float)Gun.SpreadDeg() * (1 + (float)V.Size2D() / 420 * 0.35f * (1 - (float)Gun.Ads)); if (Gun.bReloading != bWasReloading && Click) UGameplayStatics::PlaySound2D(this, Click, 0.10f, Gun.bReloading ? 1.35f : 1.7f); bWasReloading = Gun.bReloading; if (!bFire) return;
	const FRotator View = Eye->GetComponentRotation(); const FVector F = View.Vector(), R = FRotationMatrix(View).GetScaledAxis(EAxis::Y), U = FRotationMatrix(View).GetScaledAxis(EAxis::Z); const double Rr = FMath::Tan(FMath::DegreesToRadians(std::sqrt(FMath::FRand()) * Spread)), A = FMath::FRand() * 2 * jc::Pi; const FVector D = (F + R * (std::cos(A) * Rr) + U * (std::sin(A) * Rr)).GetSafeNormal(), From = Eye->GetComponentLocation();
	const FVector Mz = From + F * 62 + R * FMath::Lerp(11.0, 0.0, Gun.Ads) - U * FMath::Lerp(8.0, 6.0, Gun.Ads); const FJcShotResult H = W->Fire(this, From, D, *Gun.W, Mz); Gun.Commit(FMath::FRand()); if (H.bBody) { HitAge = 0; bHitKill = H.bKill; bHitWall = H.bThroughWall; bHitHead = H.bHead; if (H.bKill) ++Kills; }

	// 손맛: 총은 빠르게 밀렸다 돌아오고, 시선은 짧게 튀고, 노리쇠와 불빛과 탄피가 같은 순간에 나온다
	const float Ease = FMath::Lerp(1.f, 0.62f, (float)Gun.Ads); Kick.V += FVector(-175, FMath::FRandRange(-16.f, 16.f), 26) * Ease; Twist.V += FVector(210, FMath::FRandRange(-70.f, 70.f), FMath::FRandRange(-150.f, 150.f)) * Ease; Punch.V += FVector(FMath::FRandRange(22.f, 30.f), FMath::FRandRange(-13.f, 13.f), FMath::FRandRange(-26.f, 26.f)) * Ease; BoltT = 0; FlashT = 0; const float Turn = FMath::FRandRange(0.f, 360.f), Size = FMath::FRandRange(0.13f, 0.21f);
	Parts[PFlashA]->SetRelativeTransform(FTransform(FRotator(0, 0, Turn), FVector(56, 0, 4.4), FVector(Size * 1.7f, Size * 0.8f, 1))); Parts[PFlashB]->SetRelativeTransform(FTransform(FRotator(90, 0, Turn), FVector(51, 0, 4.4), FVector(Size, Size, 1)));
	if (AJcFx* Fx = W->Fx()) { Fx->Flash(Mz + F * 12, 1.f); Fx->Shell(From + F * 34 + R * FMath::Lerp(14.0, 4.0, Gun.Ads) - U * 9, V + R * FMath::FRandRange(190.f, 290.f) + U * FMath::FRandRange(110.f, 190.f) - F * 40); }
	if (USoundBase* S = Shots[FMath::RandHelper(Shots.Num())]) UGameplayStatics::PlaySound2D(this, S, 1.f, FMath::FRandRange(0.96f, 1.04f));
}

void AJcCharacter::SetGunFov()
{
	// 웹판의 화각은 세로다. 언리얼은 가로를 받는다
	double Aspect = 16.0 / 9; if (GEngine && GEngine->GameViewport) { FVector2D S; GEngine->GameViewport->GetViewportSize(S); if (S.Y > 0) Aspect = S.X / S.Y; } auto Wide = [&](double V) { return (float)FMath::RadiansToDegrees(2 * std::atan(std::tan(FMath::DegreesToRadians(V) / 2) * Aspect)); };
	Eye->SetFieldOfView(Wide(FMath::Lerp((double)WorldFov, WorldFov * 0.78, Gun.Ads) + Sprint01 * 4)); Eye->SetFirstPersonFieldOfView(Wide(FMath::Lerp(54.0, 48.0, Gun.Ads)));
}

void AJcCharacter::ShowGun(float Dt)
{
	const float Ads = FMath::SmoothStep(0.f, 1.f, (float)Gun.Ads); Kick.Step(Dt, 520, 34); Twist.Step(Dt, 430, 27); Lag.Step(Dt, 120, 17); Punch.Step(Dt, 260, 24); Drop.Step(Dt, 170, 17); BoltT += Dt; FlashT += Dt; if (!Alive()) DeadFor += Dt;
	const float Ph = Walked / 155 * PI, Amt = Bob * FMath::Lerp(1.f, 0.12f, Ads); const FVector Sway(0, FMath::Sin(Ph) * 0.9f * Amt, -FMath::Abs(FMath::Cos(Ph)) * 0.8f * Amt); const float Breath = FMath::Sin(GetWorld()->GetTimeSeconds() * 1.4f) * 0.12f * (1 - Ads * 0.7f);
	const FRotator View(AimPitch + FMath::RadiansToDegrees(Gun.RecoilPitch) + Punch.X.X * 0.35f, AimYaw - FMath::RadiansToDegrees(Gun.RecoilYaw) + Punch.X.Y * 0.35f, Punch.X.Z * 0.45f + (Alive() ? 0 : FMath::Min(DeadFor * 90, 62.f))); const float Half = GetCapsuleComponent()->GetScaledCapsuleHalfHeight(), Fall = Alive() ? 0 : FMath::Min(DeadFor * 260, 128.f);
	if (!bBench) Eye->SetWorldLocationAndRotation(GetActorLocation() + FVector(0, 0, EyeZ - Half + StepZ + Drop.X.Z * 0.5f - FMath::Abs(FMath::Sin(Ph)) * 1.1f * Bob - Fall), View); if (AController* C = GetController()) C->SetControlRotation(FRotator(AimPitch, AimYaw, 0));

	// 자리: 허리(HIP)와 조준(ADS) 사이. 값은 웹판 viewmodel 과 같다 (앞, 오른쪽, 위 cm)
	const FVector Hip(37, 13.5, -12), Sight(24, 0, -10.8); FVector P = FMath::Lerp(Hip, Sight, Ads) + Kick.X * FMath::Lerp(1.f, 0.72f, Ads) + Sway + FVector(0, 0, Breath + Drop.X.Z * 0.25f) + FVector(0, Lag.X.Y, Lag.X.Z) * FMath::Lerp(0.05f, 0.012f, Ads);
	FRotator R(Twist.X.X * 0.30f * FMath::Lerp(1.f, 0.45f, Ads) + Lag.X.Z * 0.10f * (1 - Ads * 0.8f), FMath::Lerp(3.4f, 0.f, Ads) + Twist.X.Y * 0.12f + Lag.X.Y * 0.10f * (1 - Ads * 0.8f), Twist.X.Z * 0.22f + Lag.X.Y * 0.14f * (1 - Ads)); P += FVector(-3, -5, -7) * Sprint01; R += FRotator(-16, -34, 10) * Sprint01;

	// 장전: 총을 기울이고, 왼손이 탄창으로 가고, 빼고, 새것을 끼우고, 노리쇠를 당긴다
	FVector Mag = FVector::ZeroVector, Left = FVector::ZeroVector; float Bolt = BoltT < 0.075f ? FMath::Sin(BoltT / 0.075f * PI) * 4.6f : 0; const double A = Gun.ReloadAlpha();
	if (A >= 0)
	{
		auto S = [&](double X0, double X1) { return (float)jc::Smooth(A, X0, X1); }; const float Tilt = S(0, 0.12) - S(0.80, 0.98), Reach = S(0.03, 0.15) - S(0.70, 0.84), Down = S(0.18, 0.36) - S(0.46, 0.64), Slap = FMath::Max(0.f, 1 - FMath::Abs((float)A - 0.655f) / 0.035f), Pull = S(0.78, 0.84) - S(0.86, 0.90);
		P += FVector(-2, -4, 3.5f) * Tilt + FVector(0, 0, 1.6f) * Slap; R += FRotator(11 * Tilt + 2.5f * Slap, -7 * Tilt, -24 * Tilt); Mag = FVector(0, 3.5f, -30) * Down; Left = FVector(0, 10, -10) * Reach + Mag; Bolt = FMath::Max(Bolt, Pull * 4.6f); if (Down > 0.98f) Mag.Z -= 200;
	}
	Hand->SetRelativeLocationAndRotation(P, R); auto Put = [&](int32 I, const FVector& Local) { Parts[I]->SetRelativeLocation(FRotator(0, 90, 0).RotateVector(Local)); }; // Local: 총 모양의 축 (X 오른쪽, Y 뒤, Z 위)
	Put(PMag, Mag); Put(PArmL, Left); Put(PBolt, FVector(0, Bolt, 0)); const bool bShow = Alive() && !bBench, bFlash = bShow && FlashT < 0.034f; for (int32 I = PBody; I <= PGlass; ++I) Parts[I]->SetVisibility(bShow); Parts[PFlashA]->SetVisibility(bFlash); Parts[PFlashB]->SetVisibility(bFlash); SetGunFov();
}

void AJcCharacter::Tick(float Dt)
{
	Super::Tick(Dt); UJcWorld* W = UJcWorld::Get(this); FrameMs = FMath::Lerp(FrameMs, Dt * 1000, 0.05f); if (!W || !W->Ready()) return; if (!bStarted) { bStarted = true; Respawn(); }
	Dt = FMath::Min(Dt, 0.05f); HitAge += Dt; HurtAge += Dt; if (Alive() && HurtAge > 6) Health = FMath::Min(100.f, Health + 14 * Dt); if (!bBench && Alive()) Aim(Dt); Walk(Dt); Shoot(Dt); ShowGun(Dt); if (!Alive() && DeadFor > 3) Respawn(); if (bBench) Bench(Dt);
	if (const APlayerController* PC = Cast<APlayerController>(GetController())) { if (PC->WasInputKeyJustPressed(EKeys::N)) JcNight(bNight ? 0 : 1); if (PC->WasInputKeyJustPressed(EKeys::B)) JcBench(); }
}

void AJcCharacter::JcNight(int32 On) { bNight = On != 0; for (TActorIterator<AJcVillage> It(GetWorld()); It; ++It) It->SetMood(bNight); }
void AJcCharacter::JcEnemies(int32 Count)
{
	UJcWorld* W = UJcWorld::Get(this); if (!W) return; Count = FMath::Clamp(Count, 0, 12); while (W->Enemies.Num() > Count) { AJcEnemy* E = W->Enemies.Pop().Get(); if (E) E->Destroy(); }
	for (int32 I = W->Enemies.Num(); I < Count; ++I) { FActorSpawnParameters P; P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn; if (AJcEnemy* E = GetWorld()->SpawnActor<AJcEnemy>(W->SpawnOut.At + FVector(I * 90, 0, 100), FRotator::ZeroRotator, P)) E->Seed = I + 1; }
}

void AJcCharacter::JcBench() { if (bBench) return; bBench = true; BenchAt = 0; BenchT = 0; BenchMs.Reset(); BenchGpu.Reset(); BenchRows.Reset(); if (GEngine) GEngine->SetMaxFPS(0); if (APlayerController* PC = Cast<APlayerController>(GetController())) { PC->ConsoleCommand(TEXT("r.VSync 0")); PC->ConsoleCommand(TEXT("t.MaxFPS 0")); } UE_LOG(LogJoseon, Display, TEXT("재기 시작")); }

void AJcCharacter::Bench(float)
{
	const UJcWorld* W = UJcWorld::Get(this); const FString Dir = FPaths::ProjectSavedDir() / TEXT("Bench"), Mood = bNight ? TEXT("night") : TEXT("day"); if (!W->Cameras.IsValidIndex(BenchAt)) { bBench = false; return; }
	const FJcSpot& C = W->Cameras[BenchAt]; Eye->SetWorldLocationAndRotation(C.At, FRotator(0, C.Yaw, 0)); const float Real = (float)FApp::GetDeltaTime(); BenchT += Real; if (BenchT > 3) { BenchMs.Add(Real * 1000); BenchGpu.Add(FPlatformTime::ToMilliseconds(RHIGetGPUFrameCycles())); }
	if (BenchT < 8) return; TArray<float> S = BenchMs, G = BenchGpu; S.Sort(); G.Sort(); double Sum = 0; for (float X : S) Sum += X; const int32 N = S.Num(); const FString Name = FString::Printf(TEXT("%s_%s"), *C.Name, *Mood);
	BenchRows.Add(FString::Printf(TEXT("{\"camera\":\"%s\",\"frames\":%d,\"avgMs\":%.3f,\"p50Ms\":%.3f,\"p99Ms\":%.3f,\"gpuP50Ms\":%.3f}"), *Name, N, Sum / FMath::Max(N, 1), S[N / 2], S[FMath::Min(N - 1, N * 99 / 100)], G[N / 2])); UE_LOG(LogJoseon, Display, TEXT("%s"), *BenchRows.Last()); FScreenshotRequest::RequestScreenshot(Dir / (Name + TEXT(".png")), false, false);
	BenchT = 0; BenchMs.Reset(); BenchGpu.Reset(); if (++BenchAt < W->Cameras.Num()) return; FVector2D V(0, 0); if (GEngine && GEngine->GameViewport) GEngine->GameViewport->GetViewportSize(V);
	const FString Text = FString::Printf(TEXT("{\"engine\":\"unreal\",\"gpu\":\"%s\",\"width\":%d,\"height\":%d,\"mood\":\"%s\",\"rows\":[\n%s\n]}\n"), *GRHIAdapterName, (int32)V.X, (int32)V.Y, *Mood, *FString::Join(BenchRows, TEXT(",\n"))); const FString Out = Dir / FString::Printf(TEXT("bench_%s.json"), *Mood); FFileHelper::SaveStringToFile(Text, *Out, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM); UE_LOG(LogJoseon, Display, TEXT("재기 끝: %s"), *Out); bBench = false;
}
