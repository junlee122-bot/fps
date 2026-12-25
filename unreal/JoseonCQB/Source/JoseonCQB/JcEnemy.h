#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/JcBrain.h"
#include "JcEnemy.generated.h"

class UPoseableMeshComponent;
class UStaticMeshComponent;
class USoundBase;
class UJcMovement;

/** 혼자 싸우는 적. 생각은 Core/JcBrain, 몸은 Core/JcBody 가 하고 여기서는 화면과 이동에 옮긴다 */
UCLASS()
class AJcEnemy : public ACharacter
{
	GENERATED_BODY()
public:
	AJcEnemy(const FObjectInitializer& Init);
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void Tick(float Dt) override;
	bool Alive() const { return Health > 0; }
	/** 죽었으면 true */
	bool Hurt(float Damage, const FVector& Dir, AActor* By);
	void Capsules(std::vector<jc::FCapsule>& Out) const { Body.Capsules(Out); }
	int32 Seed = 1;
private:
	void Respawn();
	void BindBones();
	void ShowBody();
	UPROPERTY() TObjectPtr<UPoseableMeshComponent> Skin;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> GunParts;
	UPROPERTY() TArray<TObjectPtr<USoundBase>> Shots;
	UPROPERTY() TObjectPtr<USoundBase> Step;
	UPROPERTY() TObjectPtr<UJcMovement> Move;
	jc::FBody Body; jc::FBrain Brain; TArray<int32> RigOf; TArray<FTransform> Fix, RestLocal; float Health = 0, DeadFor = 0, Walked = 0; double ShownY = 0; bool bStarted = false;
};
