// 웹판(three.js)과 같은 셈을 하는 작은 벡터와 쿼터니언. 좌표는 웹판 그대로 (m, y 위)
#pragma once
#include <algorithm>
#include <cmath>

namespace jc
{
constexpr double Pi = 3.14159265358979323846, Deg = Pi / 180.0;
inline double Clamp(double V, double Lo, double Hi) { return V < Lo ? Lo : V > Hi ? Hi : V; }
inline double Smooth(double X, double A, double B) { if (X <= A) return 0; if (X >= B) return 1; X = (X - A) / (B - A); return X * X * (3 - 2 * X); }
inline double Wrap(double A) { return std::atan2(std::sin(A), std::cos(A)); }
inline double Damp(double A, double B, double K, double Dt) { return A + (B - A) * (1 - std::exp(-K * Dt)); }

struct V3
{
	double X = 0, Y = 0, Z = 0;
	V3 operator+(const V3& O) const { return { X + O.X, Y + O.Y, Z + O.Z }; }
	V3 operator-(const V3& O) const { return { X - O.X, Y - O.Y, Z - O.Z }; }
	V3 operator*(double S) const { return { X * S, Y * S, Z * S }; }
	double Dot(const V3& O) const { return X * O.X + Y * O.Y + Z * O.Z; }
	V3 Cross(const V3& O) const { return { Y * O.Z - Z * O.Y, Z * O.X - X * O.Z, X * O.Y - Y * O.X }; }
	double Len() const { return std::sqrt(Dot(*this)); }
	V3 Unit() const { const double L = Len(); return L > 0 ? *this * (1 / L) : *this; }
	V3 Lerp(const V3& O, double T) const { return *this + (O - *this) * T; }
};

struct Q4
{
	double X = 0, Y = 0, Z = 0, W = 1;
	Q4 operator*(const Q4& B) const { return { X * B.W + W * B.X + Y * B.Z - Z * B.Y, Y * B.W + W * B.Y + Z * B.X - X * B.Z, Z * B.W + W * B.Z + X * B.Y - Y * B.X, W * B.W - X * B.X - Y * B.Y - Z * B.Z }; }
	Q4 Inv() const { return { -X, -Y, -Z, W }; }
	V3 operator*(const V3& V) const { const V3 Q{ X, Y, Z }, T = Q.Cross(V) * 2; return V + T * W + Q.Cross(T); }
	Q4 Unit() const { const double L = std::sqrt(X * X + Y * Y + Z * Z + W * W); return L > 0 ? Q4{ X / L, Y / L, Z / L, W / L } : Q4{}; }
	static Q4 Axis(const V3& A, double Angle) { const double S = std::sin(Angle / 2); return { A.X * S, A.Y * S, A.Z * S, std::cos(Angle / 2) }; }
	static Q4 Between(const V3& A, const V3& B) // 둘 다 단위 벡터
	{
		double R = A.Dot(B) + 1; if (R < 1e-8) return std::abs(A.X) > std::abs(A.Z) ? Q4{ -A.Y, A.X, 0, 0 }.Unit() : Q4{ 0, -A.Z, A.Y, 0 }.Unit();
		const V3 C = A.Cross(B); return Q4{ C.X, C.Y, C.Z, R }.Unit();
	}
	static Q4 Basis(const V3& A, const V3& B, const V3& C) // 세 축이 열인 회전 행렬에서
	{
		const double M11 = A.X, M21 = A.Y, M31 = A.Z, M12 = B.X, M22 = B.Y, M32 = B.Z, M13 = C.X, M23 = C.Y, M33 = C.Z, T = M11 + M22 + M33;
		if (T > 0) { const double S = 0.5 / std::sqrt(T + 1); return { (M32 - M23) * S, (M13 - M31) * S, (M21 - M12) * S, 0.25 / S }; }
		if (M11 > M22 && M11 > M33) { const double S = 2 * std::sqrt(1 + M11 - M22 - M33); return { 0.25 * S, (M12 + M21) / S, (M13 + M31) / S, (M32 - M23) / S }; }
		if (M22 > M33) { const double S = 2 * std::sqrt(1 + M22 - M11 - M33); return { (M12 + M21) / S, 0.25 * S, (M23 + M32) / S, (M13 - M31) / S }; }
		const double S = 2 * std::sqrt(1 + M33 - M11 - M22); return { (M13 + M31) / S, (M23 + M32) / S, 0.25 * S, (M21 - M12) / S };
	}
	Q4 Slerp(Q4 B, double T) const
	{
		if (T <= 0) return *this; double C = X * B.X + Y * B.Y + Z * B.Z + W * B.W; if (C < 0) { B = { -B.X, -B.Y, -B.Z, -B.W }; C = -C; }
		if (C >= 1) return *this; double SA = 1 - T, SB = T;
		if (C < 0.9995) { const double H = std::acos(C), S = std::sin(H); SA = std::sin(SA * H) / S; SB = std::sin(SB * H) / S; }
		return Q4{ X * SA + B.X * SB, Y * SA + B.Y * SB, Z * SA + B.Z * SB, W * SA + B.W * SB }.Unit();
	}
};
}
