#include "JcHud.h"
#include "JcCharacter.h"
#include "JcWorld.h"
#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Styling/CoreStyle.h"

void AJcHud::DrawHUD()
{
	Super::DrawHUD(); const AJcCharacter* P = Cast<AJcCharacter>(GetOwningPawn()); if (!P || !Canvas) return; const float W = Canvas->SizeX, H = Canvas->SizeY, U = H / 1080, Cx = W / 2, Cy = H / 2; const FLinearColor Paper(0.90f, 0.87f, 0.80f, 0.92f), Red(0.72f, 0.10f, 0.07f, 0.95f);
	auto Text = [&](const FString& S, float X, float Y, float Size, const FLinearColor& C, bool bRight = false, bool bCentre = false) { FCanvasTextItem T(FVector2D(X, Y), FText::FromString(S), FCoreStyle::GetDefaultFontStyle(TEXT("Bold"), FMath::Max(8, FMath::RoundToInt(Size * U * 0.75f))), C); T.EnableShadow(FLinearColor(0, 0, 0, 0.6f)); T.bCentreX = bCentre; if (bRight) { T.Position.X -= S.Len() * Size * U * 0.62f; } Canvas->DrawItem(T); };
	auto Line = [&](float X0, float Y0, float X1, float Y1, const FLinearColor& C, float Th) { FCanvasLineItem L(FVector2D(X0, Y0), FVector2D(X1, Y1)); L.SetColor(C); L.LineThickness = Th; Canvas->DrawItem(L); };
	const UJcWorld* G = UJcWorld::Get(this); if (!G || !G->Ready()) { Text(TEXT("데이터가 없습니다. 에디터에서 jc_build.py 를 먼저 돌려 주세요."), Cx, Cy, 26, Red, false, true); return; } if (P->bBench) { Text(TEXT("재는 중"), 30 * U, 30 * U, 20, Paper); return; }

	const float Hide = FMath::Clamp(1 - (float)P->Gun.Ads * 1.6f, 0.f, 1.f); if (Hide > 0.02f && P->Alive()) { const float Gap = FMath::Tan(FMath::DegreesToRadians(P->Spread)) / FMath::Tan(FMath::DegreesToRadians(35.f)) * Cy + 3 * U, L = 9 * U; const FLinearColor C(Paper.R, Paper.G, Paper.B, 0.85f * Hide); Line(Cx - Gap - L, Cy, Cx - Gap, Cy, C, 2 * U); Line(Cx + Gap, Cy, Cx + Gap + L, Cy, C, 2 * U); Line(Cx, Cy - Gap - L, Cx, Cy - Gap, C, 2 * U); Line(Cx, Cy + Gap, Cx, Cy + Gap + L, C, 2 * U); }
	if (P->HitAge < 0.28f) { const float A = 1 - P->HitAge / 0.28f, R0 = (8 + 5 * (1 - A)) * U, R1 = R0 + (P->bHitKill ? 13 : 9) * U; FLinearColor C = P->bHitKill || P->bHitHead ? Red : Paper; C.A = A; for (const FVector2D D : { FVector2D(1, 1), FVector2D(-1, 1), FVector2D(1, -1), FVector2D(-1, -1) }) Line(Cx + D.X * R0, Cy + D.Y * R0, Cx + D.X * R1, Cy + D.Y * R1, C, (P->bHitKill ? 3 : 2) * U); if (P->bHitWall) Text(TEXT("벽 너머"), Cx, Cy + 34 * U, 16, C, false, true); }
	Text(FString::Printf(TEXT("%d"), P->Gun.Ammo), W - 130 * U, H - 110 * U, 48, P->Gun.Ammo <= 6 ? Red : Paper, true); Text(FString::Printf(TEXT("/ %d"), P->Gun.W ? P->Gun.W->Magazine : 0), W - 118 * U, H - 88 * U, 22, Paper); if (P->Gun.bReloading) Text(TEXT("장전"), W - 118 * U, H - 122 * U, 18, Paper);
	const float Bw = 260 * U, Hp = FMath::Clamp(P->Health / 100, 0.f, 1.f); DrawRect(FLinearColor(0, 0, 0, 0.45f), 40 * U, H - 70 * U, Bw, 8 * U); DrawRect(Hp < 0.35f ? Red : Paper, 40 * U, H - 70 * U, Bw * Hp, 8 * U); Text(FString::Printf(TEXT("쓰러뜨림 %d"), P->Kills), 40 * U, H - 106 * U, 18, Paper);
	Text(FString::Printf(TEXT("%.0f fps  %.1f ms"), 1000 / FMath::Max(P->FrameMs, 0.1f), P->FrameMs), W - 20 * U, 18 * U, 16, Paper, true); Text(TEXT("WASD 이동  Shift 달리기  Ctrl 앉기  R 장전  N 낮/밤  B 재기"), 40 * U, 24 * U, 14, FLinearColor(Paper.R, Paper.G, Paper.B, 0.5f));
	if (P->HurtAge < 0.7f || !P->Alive()) { const float A = P->Alive() ? 0.30f * (1 - P->HurtAge / 0.7f) : 0.5f; DrawRect(FLinearColor(0.25f, 0.01f, 0.01f, A), 0, 0, W, H); } if (!P->Alive()) Text(TEXT("쓰러졌습니다"), Cx, Cy - 30 * U, 34, Paper, false, true);
}
