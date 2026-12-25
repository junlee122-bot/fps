#include "JcMovement.h"

UJcMovement::UJcMovement()
{
	GravityScale = 20.6f / 9.8f; JumpZVelocity = 690.f; MaxStepHeight = 42.f; MaxWalkSpeed = 700.f; MaxWalkSpeedCrouched = 700.f; MaxAcceleration = 10000.f; AirControl = 1.f; SetWalkableFloorAngle(46.f); SetCrouchedHalfHeight(61.f);
	bRunPhysicsWithNoController = true; bCanWalkOffLedgesWhenCrouching = true; NavAgentProps.bCanCrouch = true; bUseFlatBaseForFloorChecks = false; PerchRadiusThreshold = 0.f;
}

void UJcMovement::CalcVelocity(float Dt, float, bool, float)
{
	const bool bWant = !Want.IsNearlyZero(1.0); const FVector Flat(Velocity.X, Velocity.Y, 0); FVector Next;
	if (IsFalling()) Next = bWant ? Flat + (Want - Flat).GetClampedToMaxSize(Air * 100 * Dt) : Flat; else Next = Flat + ((bWant ? Want : FVector::ZeroVector) - Flat) * (1 - FMath::Exp(-(bWant ? Response : Stop) * Dt));
	Velocity.X = Next.X; Velocity.Y = Next.Y;
}
