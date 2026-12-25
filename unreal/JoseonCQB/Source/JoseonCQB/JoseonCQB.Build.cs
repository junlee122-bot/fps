using UnrealBuildTool;

public class JoseonCQB : ModuleRules
{
	public JoseonCQB(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		// 이름이 짧은 도우미 함수가 파일끼리 부딪히지 않게 따로따로 컴파일한다
		bUseUnity = false;
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore" });
		PrivateDependencyModuleNames.AddRange(new string[] { "Json", "RenderCore", "RHI", "Slate", "SlateCore" });
	}
}
