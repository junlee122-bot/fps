#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "JcGameMode.generated.h"

UCLASS()
class AJcGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	AJcGameMode();
	virtual void StartPlay() override;
};
