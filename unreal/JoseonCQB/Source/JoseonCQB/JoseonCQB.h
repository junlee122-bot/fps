#pragma once
#include "CoreMinimal.h"
#include "Core/JcMath.h"

DECLARE_LOG_CATEGORY_EXTERN(LogJoseon, Log, All);

/** 웹판 좌표(m, x 동, y 위, z 남)와 언리얼 좌표(cm, x 동, y 남, z 위)를 오간다 */
namespace JcUe
{
	inline FVector At(const jc::V3& V) { return FVector(V.X, V.Z, V.Y) * 100.0; }
	inline FVector Dir(const jc::V3& V) { return FVector(V.X, V.Z, V.Y); }
	inline FQuat Rot(const jc::Q4& Q) { return FQuat(-Q.X, -Q.Z, -Q.Y, Q.W); }
	inline jc::V3 Web(const FVector& V) { return { V.X / 100.0, V.Z / 100.0, V.Y / 100.0 }; }
	inline jc::V3 WebDir(const FVector& V) { return { V.X, V.Z, V.Y }; }
	/** 웹판의 yaw(라디안, 0 = 북, 반시계) → 언리얼 yaw(도) */
	inline double Yaw(double WebYaw) { return -90.0 - FMath::RadiansToDegrees(WebYaw); }
	inline double WebYaw(double UeYaw) { return FMath::DegreesToRadians(-90.0 - UeYaw); }
}
