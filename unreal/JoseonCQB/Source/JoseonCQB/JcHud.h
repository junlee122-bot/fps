#pragma once
#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "JcHud.generated.h"

UCLASS()
class AJcHud : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;
};
