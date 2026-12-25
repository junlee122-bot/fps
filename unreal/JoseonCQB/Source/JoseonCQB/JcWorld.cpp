#include "JcWorld.h"
#include "JoseonCQB.h"
#include "JcCharacter.h"
#include "JcEnemy.h"
#include "JcFx.h"
#include "Dom/JsonObject.h"
#include "Engine/World.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

UJcWorld* UJcWorld::Get(const UObject* Context) { const UWorld* W = Context ? Context->GetWorld() : nullptr; return W ? W->GetSubsystem<UJcWorld>() : nullptr; }

static FString DataPath(const TCHAR* Name) { return FPaths::Combine(FPaths::ProjectContentDir(), TEXT("Data"), Name); }

template <class T> static bool LoadBin(const TCHAR* Name, T& Out, FString& Err)
{
	TArray<uint8> Bytes; if (!FFileHelper::LoadFileToArray(Bytes, *DataPath(Name))) { Err = FString::Printf(TEXT("Content/Data/%s 가 없다. jc_build.py 를 먼저 돌려야 한다"), Name); return false; }
	std::string E; if (!Out.Load(Bytes.GetData(), (size_t)Bytes.Num(), E)) { Err = UTF8_TO_TCHAR(E.c_str()); return false; } return true;
}

static TSharedPtr<FJsonObject> LoadJson(const TCHAR* Name, FString& Err)
{
	FString Text; TSharedPtr<FJsonObject> O; if (!FFileHelper::LoadFileToString(Text, *DataPath(Name))) { Err = FString::Printf(TEXT("Content/Data/%s 가 없다"), Name); return nullptr; }
	if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), O) || !O.IsValid()) { Err = FString::Printf(TEXT("%s 를 읽을 수 없다"), Name); return nullptr; } return O;
}

static FVector Vec(const TArray<TSharedPtr<FJsonValue>>& A) { return FVector(A[0]->AsNumber(), A[1]->AsNumber(), A[2]->AsNumber()); }

bool UJcWorld::LoadData(FString& Err)
{
	if (!LoadBin(TEXT("ballistics.bin"), Ballistics, Err) || !LoadBin(TEXT("nav.bin"), Nav, Err) || !LoadBin(TEXT("enemy_pose.bin"), Rig, Err)) return false;
	const TSharedPtr<FJsonObject> V = LoadJson(TEXT("village.json"), Err), E = LoadJson(TEXT("enemy.json"), Err); if (!V || !E) return false;
	auto Spot = [](const TSharedPtr<FJsonObject>& O) { FJcSpot S; S.At = Vec(O->GetArrayField(TEXT("at"))); S.Yaw = (float)O->GetNumberField(TEXT("yaw")); O->TryGetStringField(TEXT("name"), S.Name); return S; };
	const TSharedPtr<FJsonObject> Sp = V->GetObjectField(TEXT("spawn")), Ho = V->GetObjectField(TEXT("hold")); SpawnIn = Spot(Sp->GetObjectField(TEXT("in"))); SpawnOut = Spot(Sp->GetObjectField(TEXT("out")));
	for (const TSharedPtr<FJsonValue>& C : V->GetArrayField(TEXT("cams"))) Cameras.Add(Spot(C->AsObject()));
	for (const TSharedPtr<FJsonValue>& P : Ho->GetArrayField(TEXT("in"))) PostsIn.push_back(JcUe::Web(Vec(P->AsArray())));
	for (const TSharedPtr<FJsonValue>& P : Ho->GetArrayField(TEXT("out"))) PostsOut.push_back(JcUe::Web(Vec(P->AsArray())));
	for (const auto& D : E->GetObjectField(TEXT("damage"))->Values) Damage.Add(FString(*D.Key), (float)D.Value->AsNumber());
	const TSharedPtr<FJsonObject> Z = E->GetObjectField(TEXT("zone")), A = E->GetObjectField(TEXT("aim")), G = E->GetObjectField(TEXT("carbine"));
	ZoneHead = (float)Z->GetNumberField(TEXT("head")); ZoneTorso = (float)Z->GetNumberField(TEXT("torso")); ZoneLimb = (float)Z->GetNumberField(TEXT("limb")); ToPlayer = (float)E->GetNumberField(TEXT("toPlayer")); EnemyHealth = (float)E->GetNumberField(TEXT("health"));
	Brain.Walk = E->GetNumberField(TEXT("walk")); Brain.Sprint = E->GetNumberField(TEXT("sprint")); Brain.CrouchSpeed = E->GetNumberField(TEXT("crouch")); Brain.AimFirst = A->GetNumberField(TEXT("first")); Brain.AimSettle = A->GetNumberField(TEXT("settle")); Brain.AimRest = A->GetNumberField(TEXT("rest"));
	const TArray<TSharedPtr<FJsonValue>>& Re = A->GetArrayField(TEXT("react")); Brain.ReactMin = Re[0]->AsNumber(); Brain.ReactMax = Re[1]->AsNumber();
	Body.Height = E->GetNumberField(TEXT("height")); Body.GunScale = FMath::Clamp(Body.Height / 1.72, 0.86, E->GetNumberField(TEXT("armScale")));
	auto Pt = [&](const TCHAR* K) { const FVector P = Vec(G->GetArrayField(K)); return jc::V3{ P.X, P.Y, P.Z }; }; Body.Grip = Pt(TEXT("grip")); Body.Fore = Pt(TEXT("fore")); Body.Mag = Pt(TEXT("mag")); Body.Muzzle = Pt(TEXT("muzzle")); Body.Butt = Pt(TEXT("butt"));
	return true;
}

void UJcWorld::OnWorldBeginPlay(UWorld& InWorld)
{
	Super::OnWorldBeginPlay(InWorld); if (bReady) return; const double T = FPlatformTime::Seconds(); FString Err; bReady = LoadData(Err);
	if (bReady) UE_LOG(LogJoseon, Display, TEXT("데이터 읽음: 탄도 삼각형 %d, 나무 마디 %d, 길 칸 %d, 뼈 %d (%.0f ms)"), Ballistics.NumTris(), Ballistics.NumNodes(), (int32)Nav.Cells.size(), (int32)Rig.Names.size(), (FPlatformTime::Seconds() - T) * 1000);
	else UE_LOG(LogJoseon, Error, TEXT("데이터를 못 읽었다: %s"), *Err);
}

AJcFx* UJcWorld::Fx() { if (!FxActor.IsValid()) FxActor = GetWorld()->SpawnActor<AJcFx>(); return FxActor.Get(); }

FJcShotResult UJcWorld::Fire(AActor* Shooter, const FVector& From, const FVector& Dir, const jc::FWeapon& W, const FVector& Muzzle)
{
	FJcShotResult R; if (!bReady) return R; const jc::V3 O = JcUe::Web(From), D = JcUe::WebDir(Dir.GetSafeNormal()); jc::FChain Chain = Ballistics.Collect(O.X, O.Y, O.Z, D.X, D.Y, D.Z);

	// 몸도 한 층이다: 맞은 자리를 층 사이에 끼워 넣고, 앞의 벽이 깎은 만큼 덜 아프게 한다
	struct FBodyHit { double T0, T1; jc::EZone Zone; AActor* Who; }; TArray<FBodyHit> Hits; std::vector<jc::FCapsule> Caps;
	auto Test = [&](AActor* Who)
	{
		FBodyHit B{ 1e9, -1e9, jc::EZone::Limb, Who }; bool bAny = false; for (const jc::FCapsule& C : Caps) { double T0, T1; if (!jc::RayCapsule(O, D, C, T0, T1) || T0 > Chain.EndT) continue; bAny = true; B.T0 = FMath::Min(B.T0, T0); B.T1 = FMath::Max(B.T1, T1); if ((uint8)C.Zone < (uint8)B.Zone) B.Zone = C.Zone; } if (bAny) Hits.Add(B);
	};
	for (const TWeakObjectPtr<AJcEnemy>& E : Enemies) if (E.IsValid() && E.Get() != Shooter && E->Alive()) { E->Capsules(Caps); Test(E.Get()); }
	if (Player.IsValid() && Player.Get() != Shooter && Player->Alive()) { Player->Capsules(Caps); Test(Player.Get()); }
	const int32 Cloth = jc::FindSurface("FABRIC"); std::vector<jc::FLayer>& L = Chain.Layers;
	for (int32 I = 0; I < Hits.Num(); ++I) { jc::FLayer B; B.Surface = Cloth; B.EntryT = Hits[I].T0; B.ExitT = Hits[I].T1; B.ThicknessCm = (B.ExitT - B.EntryT) * 100; B.Object = -10 - I; L.push_back(B); }
	std::stable_sort(L.begin(), L.end(), [](const jc::FLayer& A, const jc::FLayer& B) { return A.EntryT < B.EntryT; });

	AJcFx* F = Fx(); double Left = W.Energy, End = Chain.EndT; bool bWall = false;
	for (size_t I = 0; I < L.size(); ++I)
	{
		const jc::FLayer& A = L[I]; const double Before = Left; const jc::FPenResult P = jc::Penetrate(W.Energy, L.data(), (int)I + 1, W.K); Left = P.Residual; const bool bStop = P.StoppedAt >= 0, bDecal = jc::Surface(A.Surface).Pen == jc::EPen::Decal; const FVector In = From + Dir * A.EntryT * 100;
		if (A.Object <= -10)
		{
			const FBodyHit& B = Hits[-10 - A.Object]; const float Zone = B.Zone == jc::EZone::Head ? ZoneHead : B.Zone == jc::EZone::Torso ? ZoneTorso : ZoneLimb; float Hurt = Damage.FindRef(FString(W.Id)) * Zone * (float)(Before / W.Energy); if (F) F->Impact(In, -Dir, A.Surface, false, 0.5f, true);
			bool bDead = false; if (AJcEnemy* E = Cast<AJcEnemy>(B.Who)) bDead = E->Hurt(Hurt, Dir, Shooter); else if (AJcCharacter* C = Cast<AJcCharacter>(B.Who)) { Hurt *= ToPlayer; bDead = C->Hurt(Hurt, From); }
			if (!R.bBody) { R.bBody = true; R.bHead = B.Zone == jc::EZone::Head; R.bThroughWall = bWall; } R.bKill |= bDead; R.Damage += Hurt;
		}
		else if (F)
		{
			const FVector N = JcUe::Dir({ A.Normal[0], A.Normal[1], A.Normal[2] }); F->Impact(In + N * 0.2, N, A.Surface, false, (float)(Before / W.Energy), false); if (!bStop && !bDecal && A.ExitT > A.EntryT) F->Impact(From + Dir * (A.ExitT * 100 + 0.2), Dir, A.Surface, true, (float)(Left / W.Energy), false); if (!bDecal) bWall = true;
		}
		if (bStop) { End = A.EntryT; break; }
	}
	if (F) F->Tracer(Muzzle, From + Dir * End * 100); return R;
}
