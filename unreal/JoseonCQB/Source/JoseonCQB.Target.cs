using UnrealBuildTool;

public class JoseonCQBTarget : TargetRules
{
	public JoseonCQBTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("JoseonCQB");
	}
}
