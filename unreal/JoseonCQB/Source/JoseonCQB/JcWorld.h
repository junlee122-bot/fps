#pragma once
#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "Core/JcBrain.h"
#include "JcWorld.generated.h"

class AJcEnemy;
class AJcCharacter;
class AJcFx;
class FJsonObject;

struct FJcSpot { FString Name; FVector At = FVector::ZeroVector; float Yaw = 0; };

/** 한 발의 결과. HUD 와 소리가 쓴다 */
struct FJcShotResult { bool bBody = false; bool bKill = false; bool bHead = false; bool bThroughWall = false; float Damage = 0; };

/** 게임 규칙이 도는 자리: 탄도 데이터, 길, 인물 뼈대, 맞는 판정. 언리얼 물리는 쓰지 않는다 (웹판과 값이 같아야 하므로) */
UCLASS()
class UJcWorld : public UWorldSubsystem
{
	GENERATED_BODY()
public:
	virtual void OnWorldBeginPlay(UWorld& InWorld) override;
	bool Ready() const { return bReady; }
	FJcShotResult Fire(AActor* Shooter, const FVector& From, const FVector& Dir, const jc::FWeapon& W, const FVector& Muzzle);
	AJcFx* Fx();
	static UJcWorld* Get(const UObject* Context);

	jc::FWorld Ballistics; jc::FNav Nav; jc::FRig Rig; jc::FBrainDef Brain; jc::FBodyDef Body;
	TArray<FJcSpot> Cameras; FJcSpot SpawnIn, SpawnOut; std::vector<jc::V3> PostsIn, PostsOut;
	TMap<FString, float> Damage; float ZoneHead = 2.6f, ZoneTorso = 1.f, ZoneLimb = 0.65f, ToPlayer = 0.6f, EnemyHealth = 130.f;
	TArray<TWeakObjectPtr<AJcEnemy>> Enemies; TWeakObjectPtr<AJcCharacter> Player;
protected:
	virtual bool DoesSupportWorldType(const EWorldType::Type WorldType) const override { return WorldType == EWorldType::Game || WorldType == EWorldType::PIE; }
private:
	bool LoadData(FString& OutError);
	bool bReady = false; TWeakObjectPtr<AJcFx> FxActor;
};
