#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "JcVillage.generated.h"

class UDirectionalLightComponent;
class UExponentialHeightFogComponent;
class UInstancedStaticMeshComponent;
class UPointLightComponent;
class UPostProcessComponent;
class USkyAtmosphereComponent;
class USkyLightComponent;
class UStaticMeshComponent;
class UVolumetricCloudComponent;

/** 피맛골 전체: 건물과 소품(찍어 놓기), 등불, 해와 달, 안개, 화면 색. 에디터에서 Rebuild 가 Import 폴더의 표를 읽어 채운다 */
UCLASS()
class JOSEONCQB_API AJcVillage : public AActor
{
	GENERATED_BODY()
public:
	AJcVillage();
	virtual void BeginPlay() override;
	virtual void Tick(float Dt) override;

	/** Import/village.json, village.bin, models.json, models.bin 을 읽어 모두 다시 놓는다. 놓은 자리 수를 돌려준다. 없는 모양이 있으면 음수 */
	UFUNCTION(BlueprintCallable, Category = "JoseonCQB") int32 Rebuild();
	UFUNCTION(BlueprintCallable, Category = "JoseonCQB") void SetMood(bool bNight);
	UPROPERTY(EditAnywhere, Category = "JoseonCQB") bool bStartAtNight = false;
private:
	int32 Place(const TCHAR* Json, const TCHAR* Bin, const TCHAR* Folder, int32& Missing);
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<USceneComponent> Root;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<UDirectionalLightComponent> Sun;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<USkyAtmosphereComponent> Air;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<USkyLightComponent> Sky;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<UVolumetricCloudComponent> Cloud;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<UExponentialHeightFogComponent> Fog;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<UPostProcessComponent> Grade;
	UPROPERTY(VisibleAnywhere, Category = "JoseonCQB") TObjectPtr<UStaticMeshComponent> Walk;
	UPROPERTY() TArray<TObjectPtr<UInstancedStaticMeshComponent>> Parts;
	UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> Lamps;
	UPROPERTY() TArray<float> LampPower;
	bool bNightNow = false;
};
