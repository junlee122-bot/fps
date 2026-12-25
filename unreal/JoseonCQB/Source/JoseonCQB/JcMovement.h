#pragma once
#include "CoreMinimal.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "JcMovement.generated.h"

/** 웹판과 같은 걸음: 목표 속도에 지수로 다가가고, 손을 떼면 바로 선다 */
UCLASS()
class UJcMovement : public UCharacterMovementComponent
{
	GENERATED_BODY()
public:
	UJcMovement();
	virtual void CalcVelocity(float Dt, float Friction, bool bFluid, float BrakingDeceleration) override;
	/** 나아갈 속도 (cm/s, 수평) */
	FVector Want = FVector::ZeroVector;
	float Response = 12.f, Stop = 9.5f, Air = 9.f;
};
