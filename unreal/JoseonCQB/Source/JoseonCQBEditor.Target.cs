using UnrealBuildTool;

public class JoseonCQBEditorTarget : TargetRules
{
	public JoseonCQBEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("JoseonCQB");
	}
}
