#include "JcGameMode.h"
#include "JcCharacter.h"
#include "JcHud.h"
#include "Kismet/GameplayStatics.h"

AJcGameMode::AJcGameMode() { DefaultPawnClass = AJcCharacter::StaticClass(); HUDClass = AJcHud::StaticClass(); }
void AJcGameMode::StartPlay() { Super::StartPlay(); if (AJcCharacter* P = Cast<AJcCharacter>(UGameplayStatics::GetPlayerPawn(this, 0))) P->JcEnemies(1); }
