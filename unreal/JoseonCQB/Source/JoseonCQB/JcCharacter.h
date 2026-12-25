#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/JcBrain.h"
#include "JcCharacter.generated.h"

class UCameraComponent;
class UJcMovement;
class USoundBase;
class UStaticMeshComponent;

/** 플레이어: 걷기, 겨누기, 쏘기, 장전. 총의 상태는 Core/JcCore 의 FWeaponState 가 갖고 여기서는 화면과 손맛을 맡는다 */
UCLASS()
class AJcCharacter : public ACharacter
{
	GENERATED_BODY()
public:
	AJcCharacter(const FObjectInitializer& Init);
	virtual void BeginPlay() override;
	virtual void Tick(float Dt) override;
	bool Alive() const { return Health > 0; }
	bool Hurt(float Damage, const FVector& From);
	void Capsules(std::vector<jc::FCapsule>& Out) const;
	jc::FFoe AsFoe() const;

	/** 정해진 자리 여덟 곳에서 5초씩 재고 Saved/Bench 에 적는다. 콘솔: JcBench */
	UFUNCTION(Exec) void JcBench();
	/** 콘솔: JcNight 1 / JcNight 0 */
	UFUNCTION(Exec) void JcNight(int32 On);
	/** 콘솔: JcEnemies 3 */
	UFUNCTION(Exec) void JcEnemies(int32 Count);

	/* HUD 가 읽는 값 */
	jc::FWeaponState Gun; float Health = 100, HitAge = 9, HurtAge = 9, Spread = 0; bool bHitKill = false, bHitWall = false, bHitHead = false, bNight = false, bBench = false; FVector HurtFrom = FVector::ZeroVector; int32 Kills = 0; float FrameMs = 16;
private:
	void Aim(float Dt); void Walk(float Dt); void Shoot(float Dt); void ShowGun(float Dt); void Bench(float Dt); void Respawn(); void SetGunFov();
	UPROPERTY() TObjectPtr<UCameraComponent> Eye;
	UPROPERTY() TObjectPtr<USceneComponent> Hand;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Parts; // 몸통, 탄창, 노리쇠, 왼팔, 오른팔, 유리, 불꽃 둘
	UPROPERTY() TArray<TObjectPtr<USoundBase>> Shots;
	UPROPERTY() TObjectPtr<USoundBase> Step;
	UPROPERTY() TObjectPtr<USoundBase> Click;
	UPROPERTY() TObjectPtr<UJcMovement> Move;
	/* 손맛: 총과 시선을 스프링으로 흔든다 */
	struct FSpring { FVector X = FVector::ZeroVector, V = FVector::ZeroVector; void Step(float Dt, float K, float C, const FVector& To = FVector::ZeroVector); };
	FSpring Kick, Twist, Lag, Punch, Drop; float EyeZ = 164, StepZ = 0, LastZ = 0, Walked = 0, Bob = 0, BoltT = 9, FlashT = 9, DeadFor = 0, Sprint01 = 0, WorldFov = 70; double AimYaw = 0, AimPitch = 0; bool bWasReloading = false, bWasFalling = false, bStarted = false;
	/* 재기 */
	int32 BenchAt = -1; float BenchT = 0; TArray<float> BenchMs, BenchGpu; TArray<FString> BenchRows;
};
