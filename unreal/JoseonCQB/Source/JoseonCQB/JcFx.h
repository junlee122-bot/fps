#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "JcFx.generated.h"

class UInstancedStaticMeshComponent;
class UPointLightComponent;
class UMaterialInterface;
class USoundBase;
class USoundAttenuation;

/** 파편, 먼지, 탄흔, 탄피, 예광, 총구 불빛, 맞는 소리. 모두 미리 만들어 두고 돌려 쓴다 */
UCLASS()
class AJcFx : public AActor
{
	GENERATED_BODY()
public:
	AJcFx();
	virtual void BeginPlay() override;
	virtual void Tick(float Dt) override;
	/** Power 0..1: 들어올 때 남은 힘. bExit: 뚫고 나온 자리 */
	void Impact(const FVector& At, const FVector& Normal, int32 Surface, bool bExit, float Power, bool bFlesh);
	void Tracer(const FVector& From, const FVector& To);
	void Flash(const FVector& At, float Power);
	void Shell(const FVector& At, const FVector& Vel);
	USoundAttenuation* Falloff(float Radius);
private:
	struct FBit { FVector P = FVector::ZeroVector, V = FVector::ZeroVector, Spin = FVector::ZeroVector, Size = FVector::ZeroVector; FQuat Q = FQuat::Identity; float Life = 0, Floor = -1e6f; bool bRest = false; };
	struct FPuff { FVector P = FVector::ZeroVector, V = FVector::ZeroVector; float Life = 0, Full = 1, Size = 10, Alpha = 0; };
	struct FLine { FVector A = FVector::ZeroVector, B = FVector::ZeroVector; float Life = 0; };
	UInstancedStaticMeshComponent* Make(const TCHAR* Name, const TCHAR* Mesh, const TCHAR* Mat, int32 Count, int32 Floats);
	void Fly(TArray<FBit>& Bits, UInstancedStaticMeshComponent* Mesh, float Dt, float Bounce);
	float FloorAt(const FVector& P) const;
	UPROPERTY() TObjectPtr<USceneComponent> Root;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> ChunkMesh;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> ShellMesh;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> PuffMesh;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> LineMesh;
	UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> Lights;
	UPROPERTY() TArray<TObjectPtr<UMaterialInterface>> Holes;
	UPROPERTY() TArray<TObjectPtr<USoundBase>> Sounds;
	UPROPERTY() TMap<int32, TObjectPtr<USoundAttenuation>> Falloffs;
	TArray<FBit> Chunks, Shells; TArray<FPuff> Puffs; TArray<FLine> Lines; TArray<float> Glow; int32 NextChunk = 0, NextShell = 0, NextPuff = 0, NextLine = 0, NextLight = 0;
};
